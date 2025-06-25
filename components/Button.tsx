import React, { useState } from "react";
import { Pressable, Text } from "react-native";
import { Link } from "expo-router";

interface ButtonProps {
  title: string;
  onPress?: () => void;
  href?: string;
  type?: "primary" | "secondary";
  style?: any;
  disabled?: boolean;
}

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  href,
  type = "primary",
  style,
  disabled = false,
}) => {
  const [isPressed, setIsPressed] = useState(false);

  const buttonClasses = [
    "justify-center items-center rounded-full w-84 h-20",
    type === "primary" ? "bg-primary" : "border-primary border-2",
    disabled ? "opacity-50" : "", // Disabled state
    isPressed && !disabled ? "opacity-70" : "", // Pressed state effect
    style?.button,
  ].join(" ");

  const textClasses = [
    "font-light text-center text-lg tracking-widest",
    type === "primary" ? "text-white" : "text-primary",
    style?.title,
  ].join(" ");

  const buttonContent = (
    <Pressable
      className={buttonClasses}
      onPress={!disabled ? onPress : undefined}
      onPressIn={() => !disabled && setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      disabled={disabled}
    >
      <Text className={textClasses}>{title}</Text>
    </Pressable>
  );

  return href ? (
    <Link href={href as any} asChild>
      {buttonContent}
    </Link>
  ) : (
    buttonContent
  );
};

export default Button;
