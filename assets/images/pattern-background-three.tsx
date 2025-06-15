import Svg, {Circle, ClipPath, Defs, G, Image, LinearGradient, Path, Pattern, Rect, Stop, SvgProps, Use} from "react-native-svg";

export default function PatternBackgroundThree(props: SvgProps) {
    return (
        <Svg width="440" height="956" viewBox="0 0 440 956" fill="none">
            <G clip-path="url(#clip0_1_38)">
                <Rect width="440" height="956" fill="white" />
                <Rect width="440" height="284" fill="#6000A0" />
                <Rect width="440" height="284" fill="url(#pattern0_1_38)" fill-opacity="0.41" />
            </G>
            <Defs>
                <Pattern id="pattern0_1_38" patternContentUnits="objectBoundingBox" width="0.0909091" height="0.084507">
                    <Use xlinkHref="#image0_1_38" transform="scale(0.00227273 0.00352113)" />
                </Pattern>
                <ClipPath id="clip0_1_38">
                    <Rect width="440" height="956" fill="white" />
                </ClipPath>
                <Image id="image0_1_38" width="40" height="24" preserveAspectRatio="none" xlinkHref="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAYCAYAAACIhL/AAAAACXBIWXMAABYlAAAWJQFJUiTwAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAEhSURBVHgBvdcxDsIwDAVQu0jcga3X6MhxGDkJGxyHEYlL0I2JC1RCJR+WQJPGjl2yFCX8+CkRFmVSjMvp3q7G9ZnGsSXi/jkM226/6eN1PLtdNHcImXXIUMhwyHDIROulwdggLmJFfn3XiEO+wQb4IA2hAAqhIArn8h445Ju5IrVILxzyfD0+bpLrSm6UuG7Me+GQbyTXlRupk/TEIc+5k6g/yTCccMhzuogBGYYXDmucLGJA4umFewN/+6AVqRklXLIPSvvcP3DZPrg0UorDepNDLIXU4Ip90BupxYn7oMcPpwan6oMWZC0Oa6o+WIO04CZAb6QVlwR6IT1wWaAV6YWbBdYiMe+FKwJrkJ9ZH5wIqEcSeeHEQBWSpv8HLe8oLyQ7BzkVkGoqAAAAAElFTkSuQmCC" />
            </Defs>
        </Svg>
    )
}