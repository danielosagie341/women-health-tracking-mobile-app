/**
 * Interface props for the Button component
 * Contains also the Button Style properties
 */
import {StyleProp, ViewProps, TextProps} from "react-native";

// ============================================================================
// INTERFACE: BUTTON PROPS
// ============================================================================
export interface ButtonProps {
    title: string;
    onPress?: () => void;
    href?: string;
    type?: 'primary' | 'secondary';
    style?: ButtonStyle;
}

// =============================================================================
// INTERFACE: STYLE PROPS
// =============================================================================
export interface ButtonStyle {
    button: StyleProp<ViewProps>;
    title: StyleProp<TextProps>;
}