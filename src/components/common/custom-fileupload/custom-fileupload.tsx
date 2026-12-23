import React, { useState, useRef, useCallback, type DragEvent } from "react";
import { Box, Typography, IconButton } from "@mui/material";
import {
  CloudUpload,
  Delete,
  FileUpload,
  AttachFile,
} from "@mui/icons-material";
import {
  getFileUploadStyles,
  type FileUploadType,
  type FileUploadSize,
} from "./custom-fileupload-styles";
import { palette } from '../../../theme/palette';
import { msg } from '../../../lib/field-schemas';
import { formatBytes } from '../../../lib/formatters';

export interface FileItem {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  progress?: number;
  error?: string;
}

export interface CustomFileUploadProps {
  files?: FileItem[];
  onFilesChange?: (files: FileItem[]) => void;
  onFileAdd?: (file: FileItem) => void;
  onFileRemove?: (fileId: string) => void;
  type?: FileUploadType;
  size?: FileUploadSize;
  disabled?: boolean;
  multiple?: boolean;
  accept?: string;
  maxFiles?: number;
  maxFileSize?: number; // in bytes
  hasError?: boolean;
  errorMessage?: string;
  helperText?: string;
  placeholder?: string;
  buttonText?: string;
  className?: string;
  sx?: React.CSSProperties;
  showFileList?: boolean;
  showProgress?: boolean;
  allowDragDrop?: boolean;
  icon?: React.ReactNode;
  /** Stretch to fill the parent's height (flex column) — the drop area grows. */
  fillHeight?: boolean;
}

export default function CustomFileUpload({
  files = [],
  onFilesChange,
  onFileAdd,
  onFileRemove,
  type = "default",
  size = "md",
  disabled = false,
  multiple = false,
  accept,
  maxFiles = 10,
  maxFileSize = 10 * 1024 * 1024, // 10MB default
  hasError = false,
  errorMessage,
  helperText,
  placeholder,
  buttonText = "Choose Files",
  className,
  sx,
  showFileList = true,
  fillHeight = false,
  allowDragDrop = true,
  icon,
}: CustomFileUploadProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const styles = getFileUploadStyles(type, size);

  const validateFile = (file: File): string | undefined => {
    if (file.size > maxFileSize) {
      return msg.max('File', formatBytes(maxFileSize));
    }
    if (
      accept &&
      !accept.split(",").some((type) => {
        const trimmedType = type.trim();
        if (trimmedType.startsWith(".")) {
          return file.name.toLowerCase().endsWith(trimmedType.toLowerCase());
        }
        return file.type.match(trimmedType.replace("*", ".*"));
      })
    ) {
      return "Upload a supported file type.";
    }
    return undefined;
  };

  const createFileItem = (file: File): FileItem => {
    const error = validateFile(file);
    return {
      id: crypto.randomUUID(),
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      progress: error ? undefined : 0,
      error,
    };
  };

  const handleFileSelect = useCallback(
    (selectedFiles: FileList | null) => {
      if (!selectedFiles || disabled) return;

      const newFiles: FileItem[] = [];
      const fileArray = Array.from(selectedFiles);

      // A one-file picker swaps the held file for the new one. Refusing it
      // silently left a stale file behind — e.g. the corrected CSV after a
      // rejected import could not be picked until the page was reloaded.
      if (maxFiles === 1 && fileArray.length === 1) {
        const replacement = createFileItem(fileArray[0]);
        files.forEach((file) => onFileRemove?.(file.id));
        onFilesChange?.([replacement]);
        if (!replacement.error) onFileAdd?.(replacement);
        return;
      }

      // Check max files limit
      if (files.length + fileArray.length > maxFiles) {
        // Maximum files limit reached
        // You could show a toast notification here
        return;
      }

      fileArray.forEach((file) => {
        const fileItem = createFileItem(file);
        newFiles.push(fileItem);
      });

      const updatedFiles = [...files, ...newFiles];
      onFilesChange?.(updatedFiles);

      newFiles.forEach((fileItem) => {
        if (!fileItem.error) {
          onFileAdd?.(fileItem);
        }
      });
    },
    [files, disabled, maxFiles, maxFileSize, accept, onFilesChange, onFileAdd, onFileRemove],
  );

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    handleFileSelect(event.target.files);
    // Reset input value to allow selecting the same file again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDragOver = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!disabled && allowDragDrop) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);

    if (disabled || !allowDragDrop) return;

    const droppedFiles = event.dataTransfer.files;
    handleFileSelect(droppedFiles);
  };

  const handleRemoveFile = (fileId: string) => {
    if (disabled) return;

    const updatedFiles = files.filter((file) => file.id !== fileId);
    onFilesChange?.(updatedFiles);
    onFileRemove?.(fileId);
  };

  const handleClick = (e: React.MouseEvent) => {
    // Only stop propagation if we're actually going to open the file dialog
    if (!disabled && fileInputRef.current) {
      e.stopPropagation();
      fileInputRef.current.click();
    }
  };

  const handleFocus = () => {
    if (!disabled) {
      setIsFocused(true);
    }
  };

  const handleBlur = () => {
    setIsFocused(false);
  };

  const renderUploadArea = () => {
    const currentStyles = {
      ...styles.uploadArea,
      ...(fillHeight && { flex: 1, minHeight: 0 }),
      ...(isDragOver && styles.uploadAreaHover),
      ...(isFocused && styles.uploadAreaFocus),
      ...(hasError && styles.uploadAreaError),
      ...(disabled && styles.uploadAreaDisabled),
    };

    const labelStyles = {
      ...styles.label,
      ...(isDragOver && styles.labelHover),
      ...(disabled && styles.labelDisabled),
    };

    const iconStyles = {
      ...styles.icon,
      ...(isDragOver && styles.iconHover),
      ...(disabled && styles.iconDisabled),
    };

    if (size === "sm" && (type === "default" || type === "drag-drop")) {
      return (
        <Box
          sx={currentStyles}
          onClick={handleClick}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onMouseDown={(e) => {
            e.stopPropagation();
          }}
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: "8px",
          }}
        >
          {icon || <CloudUpload sx={{ ...iconStyles, color: palette.secondary.main }} />}
          <Typography sx={{ ...labelStyles, color: palette.secondary.main }}>
            {placeholder || "Upload Signature"}
          </Typography>
        </Box>
      );
    }

    if (type === "button") {
      const buttonStyles = {
        ...styles.button,
        ...(isDragOver && styles.buttonHover),
        ...(isFocused && styles.buttonFocus),
        ...(disabled && styles.buttonDisabled),
      };

      return (
        <button
          style={buttonStyles}
          onClick={handleClick}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          disabled={disabled}
        >
          {icon || <FileUpload />}
          <Typography sx={{ marginLeft: icon ? "8px" : 0, color: "inherit" }}>
            {buttonText}
          </Typography>
        </button>
      );
    }

    if (type === "icon") {
      return (
        <Box
          sx={currentStyles}
          onClick={handleClick}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          {icon || <AttachFile sx={iconStyles} />}
        </Box>
      );
    }

    // Default and drag-drop types - Updated to match the image design
    return (
      <Box
        sx={currentStyles}
        onClick={handleClick}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onMouseDown={(e) => {
          // Prevent the drawer from closing when clicking on the upload area
          e.stopPropagation();
        }}
      >
        {/* Upload Icon with circular background */}
        {icon ? (
          // Caller-provided icon is rendered as-is (it owns its own framing).
          <Box sx={{ marginBottom: "8px" }}>{icon}</Box>
        ) : (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: "64px",
              height: "64px",
              borderRadius: "50%",
              backgroundColor: palette.secondary['20'],
              marginBottom: "16px",
            }}
          >
            <CloudUpload
              sx={{ ...iconStyles, fontSize: "28px", color: palette.primary.main }}
            />
          </Box>
        )}

        {/* Main text — design copy via `placeholder` (a trailing "click to browse"
            renders as a link); falls back to the generic upload copy */}
        <Box sx={{ textAlign: "center", marginBottom: "8px" }}>
          <Typography sx={labelStyles}>
            {placeholder ? (
              placeholder.toLowerCase().includes("click to browse") ? (
                <>
                  <span style={{ color: palette.text.primary }}>
                    {placeholder.slice(0, placeholder.toLowerCase().indexOf("click to browse"))}
                  </span>
                  <span style={{ color: palette.primary.main, textDecoration: "underline" }}>
                    click to browse
                  </span>
                </>
              ) : (
                <span style={{ color: palette.text.primary }}>{placeholder}</span>
              )
            ) : (
              <>
                <span style={{ color: palette.primary.main }}>Click to upload</span>
                <span style={{ color: palette.neutral['40'] }}> or drag and drop</span>
              </>
            )}
          </Typography>
        </Box>

        {/* File type specifications - only show if helperText is not provided */}
        {!helperText && accept && (
          <Typography sx={styles.helperText}>
            {accept.replace(/\./g, "").toUpperCase()}, PNG, JPG or GIF (max.
            800x400px)
          </Typography>
        )}
        {!helperText && !accept && (
          <Typography sx={styles.helperText}>
            SVG, PNG, JPG or GIF (max. 800x400px)
          </Typography>
        )}
        {helperText && (
          <Typography sx={styles.helperText}>{helperText}</Typography>
        )}
      </Box>
    );
  };

  const renderFileList = () => {
    if (!showFileList || files.length === 0) return null;

    return (
      <Box sx={styles.fileList}>
        {files.map((fileItem) => (
          <Box key={fileItem.id} sx={styles.fileItem}>
            <Box sx={{ display: "flex", alignItems: "center", flex: 1 }}>
              <Typography sx={styles.fileName}>{fileItem.name}</Typography>
              <Typography sx={styles.fileSize}>
                {formatBytes(fileItem.size)}
              </Typography>
            </Box>

            {/* {showProgress && fileItem.progress !== undefined && (
              <Box sx={styles.progressBar}>
                <Box 
                  sx={{
                    ...styles.progressFill,
                    width: `${fileItem.progress}%`
                  }}
                />
              </Box>
            )} */}

            {fileItem.error && (
              <Typography sx={styles.errorMessage}>{fileItem.error}</Typography>
            )}

            <IconButton
              sx={styles.removeButton}
              onClick={() => handleRemoveFile(fileItem.id)}
              disabled={disabled}
              size="small"
            >
              <Delete fontSize="small" />
            </IconButton>
          </Box>
        ))}
      </Box>
    );
  };

  return (
    <Box
      sx={{
        ...styles.container,
        ...(fillHeight && { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }),
        ...sx,
      }}
      className={className}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple={multiple}
        accept={accept}
        onChange={handleInputChange}
        style={styles.input}
        disabled={disabled}
      />

      {renderUploadArea()}

      {renderFileList()}

      {hasError && errorMessage && (
        <Typography sx={styles.errorMessage}>{errorMessage}</Typography>
      )}

      {/* The large default/drag-drop area already shows helperText inside the
          drop zone — don't render it a second time below (design shows it once). */}
      {!hasError &&
        helperText &&
        !(size !== "sm" && (type === "default" || type === "drag-drop")) && (
          <Typography sx={styles.helperText}>{helperText}</Typography>
        )}
    </Box>
  );
}
