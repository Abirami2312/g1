/**
 * Manages a responsive HTML5 <canvas> supporting either a fixed logical
 * aspect ratio (letterboxed inside its container) or full-screen fill mode.
 * Automatically handles container resizing and devicePixelRatio scaling.
 */
export function createResponsiveCanvas(canvas, options = {}) {
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new TypeError("Expected a valid HTMLCanvasElement.");
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D rendering context.");
  }

  const container = canvas.parentElement ?? document.documentElement;
  const config = {
    mode: options.mode ?? "fixed-aspect", // "fixed-aspect" | "fullscreen"
    width: options.width ?? 1280,
    height: options.height ?? 720,
    maxDpr: options.maxDpr ?? 2,
    onResize: options.onResize ?? null,
  };

  let current = {
    width: config.width,
    height: config.height,
    cssWidth: 0,
    cssHeight: 0,
    dpr: 1,
    scale: 1,
    mode: config.mode,
  };

  let dprMediaQuery = null;

  function computeLayout() {
    const rect = container.getBoundingClientRect();
    const styles = getComputedStyle(container);
    const padX =
      parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
    const padY =
      parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);

    const availableWidth = Math.max(1, rect.width - padX);
    const availableHeight = Math.max(1, rect.height - padY);
    const dpr = Math.min(window.devicePixelRatio || 1, config.maxDpr);

    let cssWidth;
    let cssHeight;
    let logicalWidth;
    let logicalHeight;
    let scale;

    if (config.mode === "fullscreen") {
      cssWidth = Math.floor(availableWidth);
      cssHeight = Math.floor(availableHeight);
      logicalWidth = cssWidth;
      logicalHeight = cssHeight;
      scale = 1;
    } else {
      const targetAspect = config.width / config.height;
      const containerAspect = availableWidth / availableHeight;

      if (containerAspect > targetAspect) {
        cssHeight = Math.floor(availableHeight);
        cssWidth = Math.floor(cssHeight * targetAspect);
      } else {
        cssWidth = Math.floor(availableWidth);
        cssHeight = Math.floor(cssWidth / targetAspect);
      }

      logicalWidth = config.width;
      logicalHeight = config.height;
      scale = cssWidth / logicalWidth;
    }

    return {
      logicalWidth,
      logicalHeight,
      cssWidth: Math.max(1, cssWidth),
      cssHeight: Math.max(1, cssHeight),
      dpr,
      scale,
    };
  }

  function resize() {
    const layout = computeLayout();
    const pixelWidth = Math.max(1, Math.round(layout.cssWidth * layout.dpr));
    const pixelHeight = Math.max(1, Math.round(layout.cssHeight * layout.dpr));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    canvas.style.width = `${layout.cssWidth}px`;
    canvas.style.height = `${layout.cssHeight}px`;

    // Scale context so rendering uses logical coordinates.
    const scaleX = pixelWidth / layout.logicalWidth;
    const scaleY = pixelHeight / layout.logicalHeight;
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);

    current = {
      width: layout.logicalWidth,
      height: layout.logicalHeight,
      cssWidth: layout.cssWidth,
      cssHeight: layout.cssHeight,
      dpr: layout.dpr,
      scale: layout.scale,
      mode: config.mode,
    };

    if (typeof config.onResize === "function") {
      config.onResize(current);
    }

    return current;
  }

  function bindDprWatcher() {
    if (dprMediaQuery) {
      dprMediaQuery.removeEventListener("change", handleDprChange);
    }
    dprMediaQuery = window.matchMedia(
      `(resolution: ${window.devicePixelRatio || 1}dppx)`
    );
    dprMediaQuery.addEventListener("change", handleDprChange);
  }

  function handleDprChange() {
    resize();
    bindDprWatcher();
  }

  function setMode(mode) {
    if (mode !== "fixed-aspect" && mode !== "fullscreen") {
      throw new RangeError(`Unsupported canvas mode: "${mode}".`);
    }
    config.mode = mode;
    return resize();
  }

  function getSize() {
    return { ...current };
  }

  const resizeObserver =
    typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;

  if (resizeObserver) {
    resizeObserver.observe(container);
  } else {
    window.addEventListener("resize", resize);
  }

  window.addEventListener("orientationchange", resize);
  bindDprWatcher();
  resize();

  function destroy() {
    if (resizeObserver) {
      resizeObserver.disconnect();
    } else {
      window.removeEventListener("resize", resize);
    }
    window.removeEventListener("orientationchange", resize);
    if (dprMediaQuery) {
      dprMediaQuery.removeEventListener("change", handleDprChange);
      dprMediaQuery = null;
    }
  }

  return {
    canvas,
    ctx,
    getSize,
    resize,
    setMode,
    destroy,
  };
}
