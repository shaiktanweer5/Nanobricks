
"use strict";

/* =========================================
   NANOBRICKS IMAGE TOOLS
   Version 1.1.0
========================================= */

const $ = id => document.getElementById(id);

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const MAX_DIMENSION = 6000;
const MAX_PIXELS = 24000000;

const ALLOWED_FORMATS = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

/* =========================================
   AVAILABLE TOOLS
========================================= */

const tools = [

  {
    id: "compress",
    name: "Image Compressor",
    icon: "bi-arrows-angle-contract",
    color: "green",
    description: "Reduce image size using JPG or WebP quality settings."
  },

  {
    id: "resize",
    name: "Image Resizer",
    icon: "bi-arrows-fullscreen",
    color: "blue",
    description: "Resize an image to your required pixel dimensions."
  },

  {
    id: "jpg-png",
    name: "JPG to PNG",
    icon: "bi-filetype-png",
    color: "purple",
    description: "Convert a JPG image into PNG format."
  },

  {
    id: "png-jpg",
    name: "PNG to JPG",
    icon: "bi-filetype-jpg",
    color: "orange",
    description: "Convert PNG to JPG with a white background."
  },

  {
    id: "to-webp",
    name: "Image to WebP",
    icon: "bi-images",
    color: "blue",
    description: "Convert supported images into WebP format."
  },

  {
    id: "from-webp",
    name: "WebP to JPG / PNG",
    icon: "bi-arrow-left-right",
    color: "purple",
    description: "Convert WebP images into JPG or PNG."
  },

  {
    id: "crop",
    name: "Image Cropper",
    icon: "bi-crop",
    color: "orange",
    description: "Crop an image using pixel coordinates and dimensions."
  },

  {
    id: "rotate",
    name: "Image Rotate",
    icon: "bi-arrow-clockwise",
    color: "blue",
    description: "Rotate images by 90, 180 or 270 degrees."
  },

  {
    id: "flip",
    name: "Image Flip",
    icon: "bi-symmetry-horizontal",
    color: "green",
    description: "Flip images horizontally, vertically or both."
  },

  {
    id: "watermark",
    name: "Image Watermark",
    icon: "bi-fonts",
    color: "purple",
    description: "Add customizable text watermarks to images."
  },

  {
    id: "passport",
    name: "Passport Photo Maker",
    icon: "bi-person-bounding-box",
    color: "blue",
    description: "Center-crop and resize photographs to common photo dimensions."
  },

  {
    id: "metadata",
    name: "Image Metadata Viewer",
    icon: "bi-file-earmark-text",
    color: "orange",
    description: "Review basic browser-accessible image and file information."
  },

  {
    id: "remove-metadata",
    name: "Metadata Remover",
    icon: "bi-eraser",
    color: "green",
    description: "Re-encode an image without carrying over original embedded metadata."
  },

  {
    id: "base64",
    name: "Image to Base64",
    icon: "bi-code-slash",
    color: "purple",
    description: "Convert the original image file into a Base64 data URL."
  },

  {
    id: "color",
    name: "Image Color Picker",
    icon: "bi-eyedropper",
    color: "red",
    description: "Select colors directly from an uploaded image."
  }

];

/* =========================================
   APPLICATION STATE
========================================= */

let activeTool = "compress";

let currentFile = null;
let currentImage = null;

let originalURL = null;
let processedURL = null;
let processedBlob = null;

let aspectRatio = 1;

let busy = false;

/* =========================================
   HELPERS
========================================= */

function formatBytes(bytes) {

  if (bytes < 1024) {
    return bytes + " B";
  }

  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1) + " KB";
  }

  return (
    bytes / (1024 * 1024)
  ).toFixed(2) + " MB";

}

function setStatus(message, type = "") {

  $("statusMessage").textContent = message;

  $("statusMessage").className =
    "status-message " + type;

}

function setBusy(value) {

  busy = value;

  $("processBtn").disabled =
    value || !currentImage;

  $("imageInput").disabled = value;
  $("resetBtn").disabled = value;

  $("downloadBtn").disabled =
    value || !processedBlob;

  document.querySelectorAll(".tool-button")
    .forEach(button => {
      button.disabled = value;
    });

}

function safeFilename(value) {

  return String(value || "nanobricks-image")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .slice(0, 100)
    || "nanobricks-image";

}

function trackEvent(eventName, toolName) {

  if (typeof window.gtag === "function") {

    window.gtag("event", eventName, {

      event_category: "Image Tools",
      event_label: toolName

    });

  }

}

function validateDimensions(width, height) {

  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION ||
    width * height > MAX_PIXELS
  ) {

    throw new Error(
      "Image dimensions are too large or invalid. " +
      "Maximum 6000 pixels per side and 24 megapixels."
    );

  }

}

/* =========================================
   TOOL MENU
========================================= */

function renderTools() {

  const grid = $("toolGrid");

  grid.replaceChildren();

  tools.forEach(tool => {

    const button = document.createElement("button");

    button.type = "button";

    button.className =
      "tool-button";

    button.dataset.tool = tool.id;

    button.setAttribute(
      "aria-pressed",
      String(tool.id === activeTool)
    );

    const icon = document.createElement("i");

    icon.className =
      `bi ${tool.icon} tool-icon-${tool.color}`;

    icon.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");

    label.textContent = tool.name;

    button.append(icon, label);

    button.addEventListener("click", () => {

      if (busy) return;

      selectTool(tool.id);

      $("workspace").scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    });

    grid.appendChild(button);

  });

}

/* =========================================
   SELECT TOOL
========================================= */

function selectTool(toolId) {

  activeTool = toolId;

  const tool = tools.find(
    item => item.id === toolId
  );

  $("activeToolTitle").textContent =
    tool.name;

  $("activeToolDescription").textContent =
    tool.description;

  document.querySelectorAll(".tool-button")
    .forEach(button => {

      const selected =
        button.dataset.tool === toolId;

      button.classList.toggle(
        "active",
        selected
      );

      button.setAttribute(
        "aria-pressed",
        String(selected)
      );

    });

  const groups = {

    resizeSettings: "resize",
    cropSettings: "crop",
    rotateSettings: "rotate",
    flipSettings: "flip",
    watermarkSettings: "watermark",
    passportSettings: "passport"

  };

  Object.entries(groups).forEach(
    ([element, matchingTool]) => {

      $(element).hidden =
        toolId !== matchingTool;

    }
  );

  const nonImageTools = [
    "metadata",
    "base64",
    "color"
  ];

  $("outputSettings").hidden =
    nonImageTools.includes(toolId);

  $("metadataPanel").hidden = true;
  $("base64Panel").hidden = true;
  $("colorPanel").hidden = true;

  $("metadataResult").textContent = "";
  $("base64Result").value = "";

  $("outputFormat").disabled = false;

  $("grayscaleInput").checked = false;

  if (
    currentFile &&
    ALLOWED_FORMATS.includes(currentFile.type)
  ) {

    $("outputFormat").value =
      currentFile.type;

  }

  if (toolId === "jpg-png") {

    $("outputFormat").value = "image/png";
    $("outputFormat").disabled = true;

  }

  if (
    toolId === "png-jpg" ||
    toolId === "passport"
  ) {

    $("outputFormat").value = "image/jpeg";
    $("outputFormat").disabled = true;

  }

  if (toolId === "to-webp") {

    $("outputFormat").value = "image/webp";
    $("outputFormat").disabled = true;

  }

  if (
    toolId === "compress" ||
    toolId === "from-webp"
  ) {

    $("outputFormat").value = "image/jpeg";

  }

  $("toolHint").textContent =
    tool.description;

  $("processBtn").innerHTML =
    '<i class="bi bi-gear"></i> Process Image';

  if (toolId === "metadata") {

    $("processBtn").textContent =
      "View Image Metadata";

  }

  if (toolId === "base64") {

    $("processBtn").textContent =
      "Generate Base64";

  }

  if (toolId === "color") {

    $("processBtn").textContent =
      "Open Color Picker";

  }

  updateQuality();

  clearOutput();

  $("processBtn").disabled =
    !currentImage;

  setStatus(

    currentImage
      ? "Image ready. Adjust the settings and process."
      : "Upload an image to begin."

  );

}

/* =========================================
   OUTPUT RESET
========================================= */

function clearOutput() {

  if (processedURL) {

    URL.revokeObjectURL(processedURL);

  }

  processedURL = null;
  processedBlob = null;

  $("processedPreview").hidden = true;

  $("processedPreview")
    .removeAttribute("src");

  $("processedPlaceholder").hidden =
    false;

  $("outputSize").textContent = "—";

  $("outputDimensions").textContent =
    "—";

  $("outputSavings").textContent =
    "—";

  $("downloadBtn").disabled = true;

}

/* =========================================
   IMAGE LOADING
========================================= */

async function loadImage(file) {

  if (!file || busy) return;

  if (!ALLOWED_FORMATS.includes(file.type)) {

    setStatus(
      "Please choose a JPG, PNG or WebP image.",
      "error"
    );

    return;

  }

  if (file.size > MAX_FILE_SIZE) {

    setStatus(
      "Maximum supported file size is 20 MB.",
      "error"
    );

    return;

  }

  setBusy(true);

  setStatus("Loading image...");

  const newURL = URL.createObjectURL(file);

  try {

    const image = new Image();

    image.src = newURL;

    await image.decode();

    validateDimensions(
      image.naturalWidth,
      image.naturalHeight
    );

    if (originalURL) {

      URL.revokeObjectURL(originalURL);

    }

    originalURL = newURL;

    currentFile = file;
    currentImage = image;

    aspectRatio =
      image.naturalWidth /
      image.naturalHeight;

    $("fileName").textContent =
      file.name;

    $("fileType").textContent =
      file.type;

    $("fileSize").textContent =
      formatBytes(file.size);

    $("fileDimensions").textContent =
      `${image.naturalWidth} × ${image.naturalHeight}`;

    $("widthInput").value =
      image.naturalWidth;

    $("heightInput").value =
      image.naturalHeight;

    $("cropX").value = 0;
    $("cropY").value = 0;

    $("cropWidth").value =
      image.naturalWidth;

    $("cropHeight").value =
      image.naturalHeight;

    $("outputName").value =
      safeFilename(file.name) + "-processed";

    $("originalPreview").src =
      originalURL;

    $("originalPreview").hidden =
      false;

    $("originalPlaceholder").hidden =
      true;

    selectTool(activeTool);

    setStatus(
      "Image loaded successfully.",
      "success"
    );

  } catch (error) {

    URL.revokeObjectURL(newURL);

    setStatus(

      error.message ||
      "Unable to load this image.",

      "error"

    );

  } finally {

    setBusy(false);

  }

}

/* =========================================
   QUALITY CONTROL
========================================= */

function updateQuality() {

  $("qualityValue").textContent =
    $("qualityInput").value + "%";

  const isPNG =
    $("outputFormat").value === "image/png";

  $("qualityInput").disabled = isPNG;

  $("qualityGroup").hidden = isPNG;

}

/* =========================================
   ASPECT RATIO
========================================= */

function syncHeight() {

  if (!$("keepRatio").checked) return;

  const width = Number(
    $("widthInput").value
  );

  if (width > 0) {

    $("heightInput").value =
      Math.max(
        1,
        Math.round(width / aspectRatio)
      );

  }

}

function syncWidth() {

  if (!$("keepRatio").checked) return;

  const height = Number(
    $("heightInput").value
  );

  if (height > 0) {

    $("widthInput").value =
      Math.max(
        1,
        Math.round(height * aspectRatio)
      );

  }

}

/* =========================================
   CREATE CANVAS
========================================= */

function createCanvas(width, height) {

  validateDimensions(width, height);

  const canvas =
    document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context =
    canvas.getContext("2d");

  if (!context) {

    throw new Error(
      "Canvas processing is not supported."
    );

  }

  context.imageSmoothingEnabled = true;

  context.imageSmoothingQuality = "high";

  return { canvas, context };

}

/* =========================================
   IMAGE WATERMARK
========================================= */

function addWatermark(context, width, height) {

  const text =
    $("watermarkText").value.trim();

  if (!text) return;

  const fontSize = Math.min(

    500,

    Math.max(
      8,
      Number($("watermarkSize").value) || 32
    )

  );

  const position =
    $("watermarkPosition").value;

  const padding =
    Math.max(10, fontSize / 2);

  context.save();

  context.globalAlpha =
    Number($("watermarkOpacity").value) / 100;

  context.font =
    `bold ${fontSize}px Arial`;

  context.fillStyle =
    $("watermarkColor").value;

  context.shadowColor =
    "rgba(0,0,0,0.6)";

  context.shadowBlur = 4;

  let x = width - padding;
  let y = height - padding;

  context.textAlign = "right";
  context.textBaseline = "bottom";

  if (position === "bottom-left") {

    x = padding;
    context.textAlign = "left";

  }

  if (position === "top-right") {

    y = padding;
    context.textBaseline = "top";

  }

  if (position === "top-left") {

    x = padding;
    y = padding;

    context.textAlign = "left";
    context.textBaseline = "top";

  }

  if (position === "center") {

    x = width / 2;
    y = height / 2;

    context.textAlign = "center";
    context.textBaseline = "middle";

  }

  context.fillText(

    text,

    x,

    y,

    Math.max(1, width - padding * 2)

  );

  context.restore();

}

/* =========================================
   BUILD PROCESSED IMAGE
========================================= */

function buildImageCanvas() {

  const sourceWidth =
    currentImage.naturalWidth;

  const sourceHeight =
    currentImage.naturalHeight;

  let width = sourceWidth;
  let height = sourceHeight;

  let sx = 0;
  let sy = 0;

  let sw = sourceWidth;
  let sh = sourceHeight;

  let rotation = 0;

  let flipX = 1;
  let flipY = 1;

  const format =
    $("outputFormat").value;

  /* Resize */

  if (activeTool === "resize") {

    width = Number(
      $("widthInput").value
    );

    height = Number(
      $("heightInput").value
    );

  }

  /* Crop */

  if (activeTool === "crop") {

    sx = Number($("cropX").value);
    sy = Number($("cropY").value);

    sw = Number($("cropWidth").value);
    sh = Number($("cropHeight").value);

    if (

      ![sx, sy, sw, sh].every(Number.isInteger) ||

      sx < 0 ||
      sy < 0 ||

      sw < 1 ||
      sh < 1 ||

      sx + sw > sourceWidth ||
      sy + sh > sourceHeight

    ) {

      throw new Error(
        "Crop coordinates exceed the image boundaries."
      );

    }

    width = sw;
    height = sh;

  }

  /* Rotate */

  if (activeTool === "rotate") {

    rotation = Number(
      $("rotationAngle").value
    );

    if (
      rotation === 90 ||
      rotation === 270
    ) {

      width = sourceHeight;
      height = sourceWidth;

    }

  }

  /* Flip */

  if (activeTool === "flip") {

    const direction =
      $("flipDirection").value;

    if (
      direction === "horizontal" ||
      direction === "both"
    ) {

      flipX = -1;

    }

    if (
      direction === "vertical" ||
      direction === "both"
    ) {

      flipY = -1;

    }

  }

  /* Passport photo center crop */

  if (activeTool === "passport") {

    [width, height] =
      $("passportSize")
        .value
        .split(",")
        .map(Number);

    const targetRatio =
      width / height;

    const sourceRatio =
      sourceWidth / sourceHeight;

    if (sourceRatio > targetRatio) {

      sw = sourceHeight * targetRatio;

      sx = (sourceWidth - sw) / 2;

    } else {

      sh = sourceWidth / targetRatio;

      sy = (sourceHeight - sh) / 2;

    }

  }

  const { canvas, context } =
    createCanvas(width, height);

  /* White background for JPG */

  if (format === "image/jpeg") {

    context.fillStyle = "#ffffff";

    context.fillRect(
      0,
      0,
      width,
      height
    );

  }

  context.save();

  if ($("grayscaleInput").checked) {

    context.filter = "grayscale(100%)";

  }

  if (rotation !== 0) {

    context.translate(
      width / 2,
      height / 2
    );

    context.rotate(
      rotation * Math.PI / 180
    );

    context.drawImage(

      currentImage,

      -sourceWidth / 2,

      -sourceHeight / 2

    );

  } else if (
    flipX !== 1 ||
    flipY !== 1
  ) {

    context.translate(

      flipX === -1 ? width : 0,

      flipY === -1 ? height : 0

    );

    context.scale(flipX, flipY);

    context.drawImage(
      currentImage,
      0,
      0,
      width,
      height
    );

  } else {

    context.drawImage(

      currentImage,

      sx,
      sy,
      sw,
      sh,

      0,
      0,
      width,
      height

    );

  }

  context.restore();

  if (activeTool === "watermark") {

    addWatermark(
      context,
      width,
      height
    );

  }

  return canvas;

}

/* =========================================
   CANVAS TO IMAGE FILE
========================================= */

function canvasToBlob(canvas, format, quality) {

  return new Promise((resolve, reject) => {

    canvas.toBlob(

      blob => {

        if (!blob) {

          reject(
            new Error(
              "Unable to create the output image."
            )
          );

          return;

        }

        if (blob.type !== format) {

          reject(
            new Error(
              "The selected output format is not supported by this browser."
            )
          );

          return;

        }

        resolve(blob);

      },

      format,

      format === "image/png"
        ? undefined
        : quality

    );

  });

}

/* =========================================
   DISPLAY RESULTS
========================================= */

function displayResult(blob, canvas) {

  clearOutput();

  processedBlob = blob;

  processedURL =
    URL.createObjectURL(blob);

  $("processedPreview").src =
    processedURL;

  $("processedPreview").hidden =
    false;

  $("processedPlaceholder").hidden =
    true;

  $("outputSize").textContent =
    formatBytes(blob.size);

  $("outputDimensions").textContent =
    `${canvas.width} × ${canvas.height}`;

  const savings =

    (
      currentFile.size - blob.size
    ) / currentFile.size * 100;

  if (savings > 0) {

    $("outputSavings").textContent =
      savings.toFixed(1) + "% smaller";

  } else if (savings < 0) {

    $("outputSavings").textContent =
      Math.abs(savings).toFixed(1) + "% larger";

  } else {

    $("outputSavings").textContent =
      "No change";

  }

  $("downloadBtn").disabled = false;

}

/* =========================================
   BASIC METADATA VIEWER
========================================= */

function viewMetadata() {

  const metadata = {

    fileName: currentFile.name,

    mimeType: currentFile.type,

    fileSizeBytes: currentFile.size,

    fileSize: formatBytes(currentFile.size),

    width: currentImage.naturalWidth,

    height: currentImage.naturalHeight,

    megapixels: (

      currentImage.naturalWidth *

      currentImage.naturalHeight /

      1000000

    ).toFixed(2),

    aspectRatio: aspectRatio.toFixed(3),

    lastModified: new Date(

      currentFile.lastModified

    ).toLocaleString(),

    metadataScope:
      "Basic browser-accessible file information only"

  };

  $("metadataResult").textContent =
    JSON.stringify(metadata, null, 2);

  $("metadataPanel").hidden = false;

  setStatus(
    "Basic image information extracted.",
    "success"
  );

}

/* =========================================
   BASE64 CONVERTER
========================================= */

function generateBase64() {

  return new Promise((resolve, reject) => {

    const reader = new FileReader();

    reader.onload = () => {

      $("base64Result").value =
        String(reader.result);

      $("base64Panel").hidden = false;

      setStatus(
        "Base64 data URL generated.",
        "success"
      );

      resolve();

    };

    reader.onerror = () => {

      reject(
        new Error(
          "Unable to convert the image to Base64."
        )
      );

    };

    reader.readAsDataURL(currentFile);

  });

}

/* =========================================
   COLOR PICKER
========================================= */

function openColorPicker() {

  const canvas = $("colorCanvas");

  canvas.width =
    currentImage.naturalWidth;

  canvas.height =
    currentImage.naturalHeight;

  const context = canvas.getContext(
    "2d",
    { willReadFrequently: true }
  );

  if (!context) {

    throw new Error(
      "Color picker unavailable."
    );

  }

  context.drawImage(
    currentImage,
    0,
    0
  );

  $("colorPanel").hidden = false;

  setStatus(
    "Click any point on the image to select a color.",
    "success"
  );

}

function pickColor(event) {

  const canvas = $("colorCanvas");

  const rect =
    canvas.getBoundingClientRect();

  const x = Math.min(

    canvas.width - 1,

    Math.max(
      0,

      Math.floor(
        (event.clientX - rect.left) *
        canvas.width / rect.width
      )
    )

  );

  const y = Math.min(

    canvas.height - 1,

    Math.max(
      0,

      Math.floor(
        (event.clientY - rect.top) *
        canvas.height / rect.height
      )
    )

  );

  const context = canvas.getContext("2d");

  const [r, g, b, a] =

    context.getImageData(
      x,
      y,
      1,
      1
    ).data;

  const hex = "#" +

    [r, g, b]

      .map(value =>

        value
          .toString(16)
          .padStart(2, "0")

      )

      .join("")

      .toUpperCase();

  $("hexColor").textContent = hex;

  $("rgbColor").textContent =
    `RGBA(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`;

  $("colorSwatch").style.background =
    hex;

}

/* =========================================
   MAIN PROCESSING FUNCTION
========================================= */

async function processImage() {

  if (!currentImage || busy) return;

  setBusy(true);

  clearOutput();

  $("metadataPanel").hidden = true;
  $("base64Panel").hidden = true;
  $("colorPanel").hidden = true;

  setStatus("Processing image...");

  try {

    if (activeTool === "metadata") {

      viewMetadata();

    } else if (activeTool === "base64") {

      await generateBase64();

    } else if (activeTool === "color") {

      openColorPicker();

    } else {

      if (

        activeTool === "jpg-png" &&

        currentFile.type !== "image/jpeg"

      ) {

        throw new Error(
          "Please upload a JPG image for this conversion."
        );

      }

      if (

        activeTool === "png-jpg" &&

        currentFile.type !== "image/png"

      ) {

        throw new Error(
          "Please upload a PNG image for this conversion."
        );

      }

      if (
        activeTool === "from-webp" &&
        currentFile.type !== "image/webp"
      ) {

        throw new Error(
          "Please upload a WebP image."
        );

      }

      const format =
        $("outputFormat").value;

      if (

        activeTool === "from-webp" &&

        format === "image/webp"

      ) {

        throw new Error(
          "Select JPG or PNG as the output format."
        );

      }

      if (

        activeTool === "compress" &&

        format === "image/png"

      ) {

        throw new Error(
          "Select JPG or WebP to use quality-based compression."
        );

      }

      const canvas = buildImageCanvas();

      const quality = Number(

        $("qualityInput").value

      ) / 100;

      const blob = await canvasToBlob(

        canvas,

        format,

        quality

      );

      displayResult(blob, canvas);

      setStatus(

        "Image processed successfully. Download is ready.",

        "success"

      );

    }

    trackEvent(
      "image_tool_process",
      activeTool
    );

  } catch (error) {

    setStatus(

      error.message ||
      "Image processing failed.",

      "error"

    );

  } finally {

    setBusy(false);

  }

}

/* =========================================
   DOWNLOAD IMAGE
========================================= */

function downloadImage() {

  if (!processedBlob || busy) return;

  const extensions = {

    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"

  };

  const extension =
    extensions[processedBlob.type];

  if (!extension) {

    setStatus(
      "Unsupported download format.",
      "error"
    );

    return;

  }

  const filename =

    safeFilename(
      $("outputName").value
    ) +

    "." +

    extension;

  const link = document.createElement("a");

  link.href = processedURL;

  link.download = filename;

  document.body.appendChild(link);

  link.click();

  link.remove();

  setStatus(
    "Download started.",
    "success"
  );

  trackEvent(
    "image_tool_download",
    activeTool
  );

}

/* =========================================
   COPY TEXT
========================================= */

async function copyText(value) {

  if (!value) return;

  try {

    await navigator.clipboard.writeText(
      value
    );

    setStatus(
      "Copied to clipboard.",
      "success"
    );

  } catch {

    setStatus(
      "Unable to copy automatically. Select and copy the displayed text.",
      "error"
    );

  }

}

/* =========================================
   RESET
========================================= */

function resetAll() {

  if (busy) return;

  if (originalURL) {

    URL.revokeObjectURL(originalURL);

  }

  currentFile = null;
  currentImage = null;

  originalURL = null;

  aspectRatio = 1;

  $("imageInput").value = "";

  $("originalPreview").hidden = true;

  $("originalPreview")
    .removeAttribute("src");

  $("originalPlaceholder").hidden = false;

  $("fileName").textContent =
    "No file selected";

  $("fileType").textContent = "—";
  $("fileSize").textContent = "—";
  $("fileDimensions").textContent = "—";

  $("widthInput").value = "";
  $("heightInput").value = "";

  $("keepRatio").checked = true;

  $("cropX").value = 0;
  $("cropY").value = 0;

  $("cropWidth").value = "";
  $("cropHeight").value = "";

  $("qualityInput").value = 85;

  $("outputFormat").value =
    "image/jpeg";

  $("outputName").value =
    "nanobricks-image";

  $("grayscaleInput").checked = false;

  $("rotationAngle").value = "90";

  $("flipDirection").value =
    "horizontal";

  $("watermarkText").value =
    "Nanobricks";

  $("watermarkColor").value =
    "#ffffff";

  $("watermarkSize").value = 32;

  $("watermarkOpacity").value = 70;

  $("watermarkPosition").value =
    "bottom-right";

  $("passportSize").selectedIndex = 0;

  $("colorCanvas").width = 1;
  $("colorCanvas").height = 1;

  $("hexColor").textContent = "#000000";

  $("rgbColor").textContent =
    "RGB(0, 0, 0)";

  $("colorSwatch").style.background =
    "#000000";

  clearOutput();

  selectTool(activeTool);

  setBusy(false);

  setStatus(
    "Upload an image to begin."
  );

}

/* =========================================
   EVENT LISTENERS
========================================= */

$("imageInput").addEventListener(

  "change",

  event => {

    const file =
      event.target.files[0];

    loadImage(file);

    event.target.value = "";

  }

);

$("dropZone").addEventListener(

  "dragover",

  event => {

    event.preventDefault();

    if (!busy) {

      $("dropZone").classList.add(
        "dragover"
      );

    }

  }

);

$("dropZone").addEventListener(

  "dragleave",

  () => {

    $("dropZone").classList.remove(
      "dragover"
    );

  }

);

$("dropZone").addEventListener(

  "drop",

  event => {

    event.preventDefault();

    $("dropZone").classList.remove(
      "dragover"
    );

    if (busy) return;

    loadImage(
      event.dataTransfer.files[0]
    );

  }

);

$("widthInput").addEventListener(
  "input",
  syncHeight
);

$("heightInput").addEventListener(
  "input",
  syncWidth
);

$("qualityInput").addEventListener(
  "input",
  updateQuality
);

$("outputFormat").addEventListener(
  "change",
  updateQuality
);

$("processBtn").addEventListener(
  "click",
  processImage
);

$("downloadBtn").addEventListener(
  "click",
  downloadImage
);

$("resetBtn").addEventListener(
  "click",
  resetAll
);

$("colorCanvas").addEventListener(
  "click",
  pickColor
);

$("copyColor").addEventListener(

  "click",

  () => copyText(
    $("hexColor").textContent
  )

);

$("copyBase64").addEventListener(

  "click",

  () => copyText(
    $("base64Result").value
  )

);

/* Clear stale output when settings change */

document.querySelectorAll(
  ".setting-group input, .setting-group select"
).forEach(element => {

  if (element.id === "outputName") {
    return;
  }

  element.addEventListener("input", () => {

    if (busy || !processedBlob) return;

    clearOutput();

    setStatus(
      "Settings changed. Process the image again."
    );

  });

});

/* Prevent settings changing during processing */

const originalSetBusy = setBusy;

setBusy = function (value) {

  originalSetBusy(value);

  document.querySelectorAll(
    ".setting-group input, .setting-group select"
  ).forEach(element => {

    element.disabled = value;

  });

  if (!value) {

    const fixedFormatTools = [

      "jpg-png",
      "png-jpg",
      "to-webp",
      "passport"

    ];

    $("outputFormat").disabled =
      fixedFormatTools.includes(activeTool);

    updateQuality();

  }

};

/* =========================================
   APPLICATION STARTUP
========================================= */

renderTools();

selectTool("compress");

setBusy(false);
