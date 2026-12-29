import React from "react";

import { tw } from "@/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  containerClassName?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ leftIcon, rightIcon, containerClassName, className, ...props }, ref) => (
    <div className={tw("relative", containerClassName)}>
      {leftIcon && (
        <div className="text-steel-500 placeholder:text-steel-400 absolute top-0 left-3 flex h-full w-4 items-center justify-center">
          {leftIcon}
        </div>
      )}
      <input
        ref={ref}
        className={tw(
          "bg-steel-200 text-steel-950 placeholder:text-steel-950/30 focus:bg-steel-100 h-[42px] w-full rounded-lg px-3 transition-colors duration-100 outline-none",
          leftIcon && "pl-9",
          rightIcon && "pr-9",
          className
        )}
        {...props}
      />
      {rightIcon && (
        <div className="absolute top-0 right-3 flex h-full w-4 items-center justify-center">
          {rightIcon}
        </div>
      )}
    </div>
  )
);

Input.displayName = "Input";
