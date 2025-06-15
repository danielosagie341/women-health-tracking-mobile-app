import Svg, {Circle, Defs, G, LinearGradient, Path, Rect, Stop, SvgProps} from "react-native-svg";

export default function GradientBg(props: SvgProps) {
    return (
        <Svg width="440" height="956" viewBox="0 0 440 956" fill="none">
            <Rect width="440" height="956" fill="white" />
            <Path opacity="0.66" d="M440 0H0V522.963C0 522.963 42.5002 473.381 232 522.963C421.5 572.546 440 522.963 440 522.963V0Z" fill="#6000A0" fill-opacity="0.7" />
            <Path opacity="0.89" d="M0 0H440V501C440 501 382 435 220 501C58 567 0 501 0 501V0Z" fill="#6000A0" />
        </Svg>
    )
}