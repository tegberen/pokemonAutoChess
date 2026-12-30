const fs = require("fs")
const { execFileSync } = require("child_process")
const { buildSync, context } = require("esbuild")
const dotenv = require("dotenv")

dotenv.config()

const isDev = process.argv[2] === "--dev"
const isProdBuild = process.argv[2] === "--build"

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

// works out the base values of every Pokemon once here instead of in every
// browser: building them there took about half a second on each page load
let precomputedPokemonListPlugin = {
  name: "precomputed-pokemon-list-plugin",
  setup(build) {
    let cachedResult = null
    let cachedSignature = ""
    const signatureOf = (files) =>
      files
        .map((file) => fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs)
        .join()

    build.onLoad({ filter: /precomputed-pokemon-list\.ts$/ }, ({ path }) => {
      if (
        cachedResult &&
        signatureOf(cachedResult.watchFiles) === cachedSignature
      ) {
        return cachedResult
      }
      const { outputFiles, metafile } = buildSync({
        stdin: {
          contents: `
            import { PRECOMPUTED_POKEMON_LIST } from ${JSON.stringify(path)}
            process.stdout.write(
              "\\n" + JSON.stringify(PRECOMPUTED_POKEMON_LIST),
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
      const watchFiles = Object.keys(metafile.inputs)
        .filter((file) => file !== "<stdin>")
        .map((file) => require("path").join(__dirname, file))
      const signature = signatureOf(watchFiles)
      const output = execFileSync(process.execPath, ["-"], {
        cwd: __dirname,
        input: outputFiles[0].text,
        encoding: "utf8",
        maxBuffer: 64 * 1024 * 1024
      })
      const list = output.slice(output.lastIndexOf("\n") + 1)
      cachedSignature = signature
      cachedResult = {
        contents: `export const PRECOMPUTED_POKEMON_LIST = JSON.parse(${JSON.stringify(list)})`,
        loader: "js",
        watchFiles
      }
      return cachedResult
    })
  }
}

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
  plugins: [hashIndexPlugin, precomputedPokemonListPlugin],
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
        context.dispose()
      })
    }
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })

function updateHashedFilesInIndex() {
  //update hash in index.html
  const fs = require("fs")
  const path = require("path")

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
