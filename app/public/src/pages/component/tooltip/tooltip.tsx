import React, { forwardRef } from "react"
import {
  type ITooltip,
  Tooltip as ReactTooltip,
  type TooltipRefProps
} from "react-tooltip"

// scrolling moves the list under a still cursor: the open tooltip would stay
// on screen over whatever slides beneath it
export const Tooltip = forwardRef<TooltipRefProps, ITooltip>(
  function Tooltip(props, ref) {
    // passing globalCloseEvents drops react-tooltip's own default, which closes
    // a click-opened tooltip on an outside click
    const opensOnClick = Boolean(
      props.openOnClick ||
        props.openEvents?.click ||
        props.openEvents?.dblclick ||
        props.openEvents?.mousedown
    )
    return (
      <ReactTooltip
        ref={ref}
        {...props}
        globalCloseEvents={
          props.globalCloseEvents ?? {
            scroll: true,
            clickOutsideAnchor: opensOnClick
          }
        }
      />
    )
  }
)
