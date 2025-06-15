import Svg, {Circle, Defs, G, LinearGradient, Path, Rect, Stop, SvgProps} from "react-native-svg";

export default function GradientBgTwo(props: SvgProps) {
    return (
        <Svg width="440" height="956" viewBox="0 0 440 956" fill="none">
            <Rect width="440" height="956" fill="url(#paint0_linear_5_214)" />
            <Defs>
                <LinearGradient id="paint0_linear_5_214" x1="220" y1="0" x2="220" y2="956" gradientUnits="userSpaceOnUse">
                    <Stop offset="0.208333" stop-color="#6000A0" />
                    <Stop offset="1" stop-color="#E1699D" />
                </LinearGradient>
            </Defs>
        </Svg>
    )
}