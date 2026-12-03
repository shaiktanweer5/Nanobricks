"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const elements = {
        imageInput: document.getElementById("image-input"),
        dropZone: document.getElementById("drop-zone"),
        originalPreview: document.getElementById("original-preview"),
        processedPreview: document.getElementById("processed-preview"),
        originalPlaceholder: document.getElementById("original-placeholder"),
        processedPlaceholder: document.getElementById("processed-placeholder"),

        originalFileName: document.getElementById("original-file-name"),
        originalFileType: document.getElementById("original-file-type"),
        originalFileSize: document.getElementById("original-file-size"),
        originalDimensions: document.getElementById("original-dimensions"),

        widthInput: document.getElementById("width-input"),
        heightInput: document.getElementById("height-input"),
        keepRatio: document.getElementById("keep-ratio"),
        formatSelect: document.getElementById("format-select"),
        qualityInput: document.getElementById("quality-input"),
        qualityValue: document.getElementById("quality-value"),
        grayscaleToggle: document.getElementById("grayscale-toggle"),
        outputName: document.getElementById("output-name"),

        processBtn: document.getElementById("process-btn"),
        resetBtn: document.getElementById("reset-btn"),
        downloadBtn: document.getElementById("download-btn"),
        statusBox: document.getElementById("status-box"),

        outputFileSize: document.getElementById("output-file-size"),
        outputDimensions: document.getElementById("output-dimensions"),
        outputSavings: document.getElementById("output-savings")
    };

    let currentFile = null;
    let currentImage = null;
    let originalWidth = 0;
    let originalHeight = 0;
    let aspectRatio = 1;
    let processedBlob = null;
    let processedObjectUrl = null;

    function setStatus(message) {
        elements.statusBox.textContent = message;
    }

    function formatBytes(bytes) {
        if (!Number.isFinite(bytes) || bytes <= 0) {
            return "0 Bytes";
        }

        const sizes = ["Bytes", "KB", "MB", "GB"];
        const index = Math.min(
            Math.floor(Math.log(bytes) / Math.log(1024)),
            sizes.length - 1
        );

        const value = bytes / Math.pow(1024, index);
        return `${value.toFixed(index === 0 ? 0 : 2)} ${sizes[index]}`;
    }

    function getMimeExtension(mimeType) {
        const map = {
            "image/jpeg": "jpg",
            "image/png": "png",
            "image/webp": "webp"
        };

        return map[mimeType] || "jpg";
    }

    function sanitizeFileName(name) {
        return String(name)
            .trim()
            .replace(/\.[^.]+$/, "")
            .replace(/[^a-zA-Z0-9-_ ]/g, "")
            .replace(/\s+/g, "-")
            .replace(/-+/g, "-")
            || "processed-image";
    }

    function updateQualityText() {
        elements.qualityValue.textContent =
            `${elements.qualityInput.value}%`;
    }

    function resetOutput() {
        processedBlob = null;

        if (processedObjectUrl) {
            URL.revokeObjectURL(processedObjectUrl);
            processedObjectUrl = null;
        }

        elements.processedPreview.removeAttribute("src");
        elements.processedPreview.style.display = "none";
        elements.processedPlaceholder.style.display = "block";

        elements.outputFileSize.textContent = "-";
        elements.outputDimensions.textContent = "-";
        elements.outputSavings.textContent = "-";

        elements.downloadBtn.disabled = true;
    }

    function updateDimensionInputs(width, height) {
        elements.widthInput.value = width;
        elements.heightInput.value = height;
    }

    function updateOriginalInfo(file, image) {
        elements.originalFileName.textContent = file.name;
        elements.originalFileType.textContent = file.type || "Unknown";
        elements.originalFileSize.textContent = formatBytes(file.size);
        elements.originalDimensions.textContent =
            `${image.naturalWidth} × ${image.naturalHeight}`;
    }

    function setOriginalPreview(src) {
        elements.originalPreview.src = src;
        elements.originalPreview.style.display = "block";
        elements.originalPlaceholder.style.display = "none";
    }

    function handleFileSelection(file) {
        if (!file) {
            return;
        }

        if (!file.type.startsWith("image/")) {
            setStatus("Please select a valid image file.");
            return;
        }

        currentFile = file;
        resetOutput();

        const reader = new FileReader();

        reader.onload = () => {
            const image = new Image();

            image.onload = () => {
                currentImage = image;
                originalWidth = image.naturalWidth;
                originalHeight = image.naturalHeight;
                aspectRatio = originalWidth / originalHeight;

                updateOriginalInfo(file, image);
                setOriginalPreview(reader.result);
                updateDimensionInputs(originalWidth, originalHeight);

                elements.outputName.value =
                    `${sanitizeFileName(file.name)}-processed`;

                setStatus(
                    "Image loaded successfully. Adjust the settings and click Process Image."
                );
            };

            image.onerror = () => {
                setStatus("Could not read the selected image.");
            };

            image.src = reader.result;
        };

        reader.onerror = () => {
            setStatus("Something went wrong while reading the file.");
        };

        reader.readAsDataURL(file);
    }

    function syncHeightFromWidth() {
        if (!elements.keepRatio.checked || !aspectRatio) {
            return;
        }

        const width = Number(elements.widthInput.value);

        if (!Number.isFinite(width) || width <= 0) {
            return;
        }

        elements.heightInput.value = Math.round(width / aspectRatio);
    }

    function syncWidthFromHeight() {
        if (!elements.keepRatio.checked || !aspectRatio) {
            return;
        }

        const height = Number(elements.heightInput.value);

        if (!Number.isFinite(height) || height <= 0) {
            return;
        }

        elements.widthInput.value = Math.round(height * aspectRatio);
    }

    function updateProcessedPreview(blob) {
        if (processedObjectUrl) {
            URL.revokeObjectURL(processedObjectUrl);
        }

        processedObjectUrl = URL.createObjectURL(blob);

        elements.processedPreview.src = processedObjectUrl;
        elements.processedPreview.style.display = "block";
        elements.processedPlaceholder.style.display = "none";
    }

    function processImage() {
        if (!currentImage || !currentFile) {
            setStatus("Please upload an image first.");
            return;
        }

        let targetWidth = Number(elements.widthInput.value);
        let targetHeight = Number(elements.heightInput.value);

        if (!Number.isFinite(targetWidth) || targetWidth <= 0) {
            targetWidth = originalWidth;
        }

        if (!Number.isFinite(targetHeight) || targetHeight <= 0) {
            targetHeight = originalHeight;
        }

        const mimeType = elements.formatSelect.value;
        const quality = Number(elements.qualityInput.value) / 100;
        const applyGrayscale = elements.grayscaleToggle.checked;

        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");

        canvas.width = targetWidth;
        canvas.height = targetHeight;

        if (!context) {
            setStatus("Canvas is not supported in this browser.");
            return;
        }

        context.clearRect(0, 0, targetWidth, targetHeight);
        context.filter = applyGrayscale ? "grayscale(100%)" : "none";
        context.drawImage(currentImage, 0, 0, targetWidth, targetHeight);

        setStatus("Processing image...");

        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    setStatus("Could not generate the processed image.");
                    return;
                }

                processedBlob = blob;
                updateProcessedPreview(blob);

                elements.outputFileSize.textContent = formatBytes(blob.size);
                elements.outputDimensions.textContent =
                    `${targetWidth} × ${targetHeight}`;

                const difference = currentFile.size - blob.size;
                const percent = currentFile.size > 0
                    ? (difference / currentFile.size) * 100
                    : 0;

                if (difference > 0) {
                    elements.outputSavings.textContent =
                        `${formatBytes(difference)} smaller (${percent.toFixed(1)}%)`;
                } else if (difference < 0) {
                    elements.outputSavings.textContent =
                        `${formatBytes(Math.abs(difference))} larger`;
                } else {
                    elements.outputSavings.textContent = "No change";
                }

                elements.downloadBtn.disabled = false;
                setStatus("Image processed successfully. You can now download it.");
            },
            mimeType,
            mimeType === "image/png" ? undefined : quality
        );
    }

    function downloadProcessedImage() {
        if (!processedBlob) {
            setStatus("Please process the image before downloading.");
            return;
        }

        const extension = getMimeExtension(elements.formatSelect.value);
        const fileNameBase = sanitizeFileName(
            elements.outputName.value || "processed-image"
        );

        const downloadUrl = URL.createObjectURL(processedBlob);
        const link = document.createElement("a");

        link.href = downloadUrl;
        link.download = `${fileNameBase}.${extension}`;

        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => {
            URL.revokeObjectURL(downloadUrl);
        }, 1000);

        setStatus("Download started.");
    }

    function resetAll() {
        currentFile = null;
        currentImage = null;
        originalWidth = 0;
        originalHeight = 0;
        aspectRatio = 1;

        elements.imageInput.value = "";
        elements.widthInput.value = "";
        elements.heightInput.value = "";
        elements.formatSelect.value = "image/jpeg";
        elements.qualityInput.value = "85";
        elements.grayscaleToggle.checked = false;
        elements.outputName.value = "";

        updateQualityText();

        elements.originalPreview.removeAttribute("src");
        elements.originalPreview.style.display = "none";
        elements.originalPlaceholder.style.display = "block";

        elements.originalFileName.textContent = "No file selected";
        elements.originalFileType.textContent = "-";
        elements.originalFileSize.textContent = "-";
        elements.originalDimensions.textContent = "-";

        resetOutput();

        setStatus("Upload an image to begin.");
    }

    elements.imageInput.addEventListener("change", (event) => {
        const [file] = event.target.files;
        handleFileSelection(file);
    });

    elements.dropZone.addEventListener("dragover", (event) => {
        event.preventDefault();
        elements.dropZone.classList.add("dragover");
    });

    elements.dropZone.addEventListener("dragleave", () => {
        elements.dropZone.classList.remove("dragover");
    });

    elements.dropZone.addEventListener("drop", (event) => {
        event.preventDefault();
        elements.dropZone.classList.remove("dragover");

        const file = event.dataTransfer.files[0];
        handleFileSelection(file);
    });

    elements.widthInput.addEventListener("input", syncHeightFromWidth);
    elements.heightInput.addEventListener("input", syncWidthFromHeight);

    elements.qualityInput.addEventListener("input", updateQualityText);
    elements.processBtn.addEventListener("click", processImage);
    elements.downloadBtn.addEventListener("click", downloadProcessedImage);
    elements.resetBtn.addEventListener("click", resetAll);

    updateQualityText();
    resetAll();
});