import { FileCheckIcon, ImageUpIcon } from "lucide-react";
import type { ChangeEvent } from "react";
import React, { useState } from "react";
import type { ControllerRenderProps, FieldValues } from "react-hook-form";

import { tw } from "@/utils";

export const Uploader = ({
  value,
  onChange,
}: ControllerRenderProps<FieldValues, "image_file">) => {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleImageUploadClick = () => {
    inputRef.current?.click();
  };

  const updateImage = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      onChange(file);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleFileDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files && event.dataTransfer.files[0]) {
      const file = event.dataTransfer.files[0];
      onChange(file);
    }
  };

  const handleRemove = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (inputRef.current) {
      inputRef.current.value = "";
    }
    onChange(undefined);
  };

  return (
    <div
      className={tw(
        "bg-steel-800 text-steel-300 placeholder:text-steel-950/30 hover:bg-steel-700 relative flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-transparent p-6 transition-all duration-100 outline-none",
        isDragging && "border-fern-400 bg-steel-700"
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleFileDrop}
      onClick={handleImageUploadClick}
    >
      {value ? (
        <FileCheckIcon size={32} absoluteStrokeWidth />
      ) : (
        <ImageUpIcon size={32} absoluteStrokeWidth />
      )}
      {value ? (
        <div className="text-center">
          {value.name}
          <button
            type="button"
            className="text-fern-400 hover:text-fern-500 ml-2 inline items-center font-medium"
            onClick={handleRemove}
          >
            Remove
          </button>
        </div>
      ) : (
        <div className="text-center">Choose or drop an image (max 10MB)</div>
      )}
      <input
        ref={inputRef}
        type="file"
        onChange={updateImage}
        accept="image/*"
        className={tw(
          "file:text-foreground bg-steel-200 text-steel-950 placeholder:text-steel-950/30 focus:bg-steel-100 hidden h-[42px] w-full rounded-lg border-0 px-3 transition-colors duration-100 outline-none"
        )}
      />
    </div>
  );
};

Uploader.displayName = "Uploader";
