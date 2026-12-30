const fs = require("fs")
const path = require("path")
const { createHash } = require("crypto")
const { execFileSync } = require("child_process")
const { buildSync, context } = require("esbuild")
const dotenv = require("dotenv")

dotenv.config()

const isDev = process.argv[2] === "--dev"
const isProdBuild = process.argv[2] === "--build"

const CLIENT_DIR = "app/public/dist/client"

const hashOf = (content) =>
  createHash("sha1").update(content).digest("hex").slice(0, 10)

let hashIndexPlugin = {
  name: "hash-index-plugin",
  setup(build) {
    build.onStart(() => {
      const files = fs.readdirSync("app/public/dist/client")
      files.forEach((file) => {
        // remove old files, their source maps too, or every build leaves one
        const isOldOutput =
          file.startsWith("index-") && /\.(js|css)(\.map)?$/.test(file)
        if (isOldOutput) {
          fs.unlinkSync(`app/public/dist/client/${file}`)
        }
      })
    })
    build.onEnd((result) => {
      if (result.errors.length > 0) {
        console.log(`build ended with ${result.errors.length} errors`)
      }
      updateHashedFilesInIndex()
    })
  }
}

// the JSON of a value the game's own code works out, computed at build time
function evaluateGameCode(imports, expression) {
  const { outputFiles, metafile } = buildSync({
    stdin: {
      contents: `
        ${imports}
        process.stdout.write(
          "\\n" + JSON.stringify(${expression}),
          () => process.exit(0)
        )`,
      resolveDir: __dirname
    },
    bundle: true,
    platform: "node",
    packages: "external",
    metafile: true,
    write: false
  })
  const output = execFileSync(process.execPath, ["-"], {
    cwd: __dirname,
    input: outputFiles[0].text,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024
  })
  return {
    json: output.slice(output.lastIndexOf("\n") + 1),
    watchFiles: Object.keys(metafile.inputs)
      .filter((file) => file !== "<stdin>")
      .map((file) => path.join(__dirname, file))
  }
}

// replaces a module by one computed here, again only when a file it read changed
function computedModulePlugin(name, filter, compute) {
  const signatureOf = (files) =>
    files
      .map((file) => fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs)
      .join()
  return {
    name,
    setup(build) {
      let cachedResult = null
      let cachedSignature = ""
      build.onLoad({ filter }, (args) => {
        if (
          !cachedResult ||
          signatureOf(cachedResult.watchFiles) !== cachedSignature
        ) {
          cachedResult = { ...compute(args.path), loader: "js" }
          cachedSignature = signatureOf(cachedResult.watchFiles)
        }
        return cachedResult
      })
    }
  }
}

// works out the base values of every Pokemon once here instead of in every
// browser: building them there took about half a second on each page load
const precomputedPokemonListPlugin = computedModulePlugin(
  "precomputed-pokemon-list-plugin",
  /precomputed-pokemon-list\.ts$/,
  (modulePath) => {
    const { json, watchFiles } = evaluateGameCode(
      `import { PRECOMPUTED_POKEMON_LIST } from ${JSON.stringify(modulePath)}`,
      "PRECOMPUTED_POKEMON_LIST"
    )
    return {
      contents: `export const PRECOMPUTED_POKEMON_LIST = JSON.parse(${JSON.stringify(json)})`,
      watchFiles
    }
  }
)

// joins the default portrait of every Pokemon into one file: a match needs all
// of them, which used to be over a thousand requests
const portraitPackPlugin = computedModulePlugin(
  "portrait-pack-plugin",
  /portrait-pack-url\.ts$/,
  () => {
    const { json, watchFiles } = evaluateGameCode(
      `import { PkmIndex } from "./app/types/enum/Pokemon"
       import { getPortraitSrc } from "./app/utils/avatar"`,
      "Object.values(PkmIndex).map((index) => getPortraitSrc(index))"
    )
    const portraits = {}
    for (const src of new Set(JSON.parse(json))) {
      const file = [
        // the packed assets are smaller, but only exist after `assetpack`
        path.join(CLIENT_DIR, src),
        path.join("app/public/src", src)
      ].find((candidate) => fs.existsSync(candidate))
      if (file) portraits[src] = fs.readFileSync(file).toString("base64")
    }
    const pack = JSON.stringify(portraits)
    const packName = `portraits-${hashOf(pack)}.json`
    fs.readdirSync(CLIENT_DIR)
      .filter((file) => /^portraits-\w+\.json$/.test(file))
      .forEach((file) => fs.unlinkSync(path.join(CLIENT_DIR, file)))
    fs.writeFileSync(path.join(CLIENT_DIR, packName), pack)
    return {
      contents: `export const PORTRAIT_PACK_URL = "/${packName}"`,
      watchFiles: [
        ...watchFiles,
        path.join(__dirname, "app/public/src/assets/atlas.json")
      ]
    }
  }
)

context({
  entryPoints: ["./app/public/src/index.tsx"],
  entryNames: "[dir]/[name]-[hash]",
  assetNames: "[dir]/[name]-[hash]",
  outfile: "app/public/dist/client/index.js",
  external: ["assets/*"],
  bundle: true,
  metafile: true,
  // dev keeps readable names but drops whitespace and dead syntax: the
  // unminified bundle took over a second to parse on every refresh
  minifyWhitespace: true,
  minifySyntax: true,
  minifyIdentifiers: isProdBuild,
  sourcemap: isProdBuild,
  plugins: [hashIndexPlugin, precomputedPokemonListPlugin, portraitPackPlugin],
  target: "es2016",
  define: {
    "process.env.FIREBASE_API_KEY": `"${process.env.FIREBASE_API_KEY}"`,
    "process.env.FIREBASE_AUTH_DOMAIN": `"${process.env.FIREBASE_AUTH_DOMAIN}"`,
    "process.env.FIREBASE_PROJECT_ID": `"${process.env.FIREBASE_PROJECT_ID}"`,
    "process.env.FIREBASE_STORAGE_BUCKET": `"${process.env.FIREBASE_STORAGE_BUCKET}"`,
    "process.env.FIREBASE_MESSAGING_SENDER_ID": `"${process.env.FIREBASE_MESSAGING_SENDER_ID}"`,
    "process.env.FIREBASE_APP_ID": `"${process.env.FIREBASE_APP_ID}"`,
    "process.env.DISCORD_SERVER": `"${process.env.DISCORD_SERVER}"`,
    "process.env.MIN_HUMAN_PLAYERS": `"${process.env.MIN_HUMAN_PLAYERS}"`,
    "process.env.MODE": `"${process.env.MODE}"`
  }
})
  .then((context) => {
    if (isDev) {
      // Enable watch mode
      context.watch()
    } else {
      // Build once and exit if not in watch mode
      context.rebuild().then((result) => {
        if (result.metafile) {
          // use https://esbuild.github.io/analyze/ to analyse
          fs.writeFileSync(
            "app/public/dist/client/esbuild.meta.json",
            JSON.stringify(result.metafile)
          )
        }
        writeAssetsManifest()
        context.dispose()
      })
    }
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })

// lets sw.js keep the files an update did not change
function writeAssetsManifest() {
  const manifestFile = path.join(CLIENT_DIR, "assets-manifest.json")
  const assetsDir = path.join(CLIENT_DIR, "assets")
  fs.rmSync(manifestFile, { force: true })
  if (!fs.existsSync(assetsDir)) return

  const serviceWorker = fs.readFileSync(path.join(CLIENT_DIR, "sw.js"), "utf8")
  const version = serviceWorker.match(/CACHE v([\d.-]+)/)[1]
  const files = {}
  const listFiles = (directory) =>
    fs
      .readdirSync(directory, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .flatMap((entry) => {
        const file = path.join(directory, entry.name)
        return entry.isDirectory() ? listFiles(file) : [file]
      })
  const urlOf = (file) =>
    `/${path.relative(CLIENT_DIR, file).split(path.sep).join("/")}`

  // one hash for all the portraits of a Pokemon: there are 49,000 of them, and
  // players download the whole list with every update
  const portraitsDir = path.join(assetsDir, "portraits")
  const portraitHashes = new Map()
  for (const file of listFiles(assetsDir)) {
    const content = fs.readFileSync(file)
    if (!file.startsWith(portraitsDir + path.sep)) {
      files[urlOf(file)] = hashOf(content)
      continue
    }
    const [folder] = path.relative(portraitsDir, file).split(path.sep)
    const key = urlOf(path.join(portraitsDir, folder))
    if (!portraitHashes.has(key)) portraitHashes.set(key, createHash("sha1"))
    portraitHashes.get(key).update(urlOf(file)).update(content)
  }
  portraitHashes.forEach((hash, key) => {
    files[key] = hash.digest("hex").slice(0, 10)
  })
  fs.readdirSync(CLIENT_DIR)
    .filter((file) => file.startsWith("portraits-"))
    .forEach((file) => (files[`/${file}`] = file))
  fs.writeFileSync(manifestFile, JSON.stringify({ version, files }))
}

function updateHashedFilesInIndex() {
  //update hash in index.html
  const distDir = path.join(__dirname, "app/public/dist/client")
  const htmlFile = path.join(__dirname, "app/views/index.html")
  const htmlOutputFile = path.join(distDir, "index.html")

  // Find the hashed script file
  const scriptFile = fs
    .readdirSync(distDir)
    .find((file) => file.startsWith("index-") && file.endsWith(".js"))
  const cssFile = fs
    .readdirSync(distDir)
    .find((file) => file.startsWith("index-") && file.endsWith(".css"))

  if (scriptFile) {
    // Read the HTML file
    let htmlContent = fs.readFileSync(htmlFile, "utf8")

    // Replace the placeholder with the actual script tag
    htmlContent = htmlContent
      .replace(
        '<script src="index.js" defer></script>',
        `<script src="${scriptFile}" defer></script>`
      )
      .replace(
        `<link rel="stylesheet" type="text/css" href="index.css" />`,
        `<link rel="stylesheet" type="text/css" href="${cssFile}">`
      )

    // Write the updated HTML back to the file
    fs.writeFileSync(htmlOutputFile, htmlContent, "utf8")
  } else {
    console.error("Hashed entry files not found.")
  }
}
