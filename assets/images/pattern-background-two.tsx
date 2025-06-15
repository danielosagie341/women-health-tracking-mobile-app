import Svg, {Circle, ClipPath, Defs, G, Image, LinearGradient, Path, Pattern, Rect, Stop, SvgProps, Use} from "react-native-svg";

export default function PatternBackgroundTwo(props: SvgProps) {
    return (

        <Svg width="440" height="956" viewBox="0 0 440 956" fill="none">
            <G clip-path="url(#clip0_27_13)">
                <Rect width="440" height="956" fill="#F0EEEE" />
                <Rect y="-1" width="440" height="379" fill="#E1699D" />
                <Rect y="-1" width="440" height="379" fill="url(#pattern0_27_13)" fill-opacity="0.46" />
            </G>
            <Defs>
                <Pattern id="pattern0_27_13" patternContentUnits="objectBoundingBox" width="0.236364" height="0.137203">
                    <Use xlinkHref="#image0_27_13" transform="scale(0.00227273 0.00263852)" />
                </Pattern>
                <ClipPath id="clip0_27_13">
                    <Rect width="440" height="956" fill="white" />
                </ClipPath>
                <Image id="image0_27_13" width="104" height="52" preserveAspectRatio="none" xlinkHref="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGgAAAA0CAYAAABmUH0tAAAACXBIWXMAABYlAAAWJQFJUiTwAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAMJSURBVHgB7ZxPctMwFIffc2FgWU5AVtDMMEN0AuiyBKbkBLQ3aE/Q5ATkBoQTUAbSLgsnsNmQwIIJN8gOGogeUpiAnXiYFEv2k6xvJgurfzZfniw9/yxMhmOCFK32DkKADZH6TNIDH4dfbkOADRFgVtAlzToQYENEc3qfHsAI9iHAhgh+fu9nRggexmfjIwiwYLEgSM7GF1pManhK8GNXtO8lEKgUvUgAQjrUUv4O0zbC9YtQSdXzZ0kdvx0fIcLznN+ZEFAPYJ6EiiqfzJ4nfjPqYoQnG/zZFJASAvkaLvFUdJoTCFhhbVP6u5K0JNqGjcEBzWQviDJPbtcgPh81YA5dJeoZbP6vpupe1hOPdvoQMMY/2zoLUURPUUb7gNjapKrUFNm9v3e3BwEj/FffLR5+VrLmLYTF/aqx+nNCOA6VZIbCjdH8e5aa7mZShHtScSIoiHi80yfA3bV91A18AYHCFBakEe07CRFl7zu6ZfQqvsJKMJCHEUEaXUlqwnyXGbx209lOxIfzTyfqc4VVrB2MCdKQVBvXFLiFD8BBtByS1FWfQdWSjAqCLTzNXNP6Co87SznL66olGRUk9tZWbQ1wDCnl19WxKiWZrSAPEO3mQDWHD1fHq5JkQ9AkfeFixoGTJPOCPMk4cJFkXJBPGQcOksxXkGcZh6olWQkp+phxiIejA9UcXmtfqe79gerevwRLWFnF+ZhxqKqSrMV8fc04lF1JVnPYvmYcypRkPSjva8ahLEmlvMnga8ahDEmlvmriY8bBtiQW7wK5nnGwKYndy1quZhzyJKkleE88aXahAOy62a5mHFb3SSbkaNhV0JK8fRTNvt0SHTEFxuhKAgkNE3I0bAVpVltGpr6VLsH6gZ0vGYci8H6i6kHGoSisBfmQcShKyCQwxwVBk/RF3c5x4C+o5uc4sBdU93Mc+FdQzc9xYL1RXVLncxycWMXV+RwHJypIU9dzHJwRpNkk4+DbeXdObVR1o5QIjrPTnd8410lYPC+KpCAia2FBTjg9HeRlHHyb4n4BSvrn1G9iWhIAAAAASUVORK5CYII=" />
            </Defs>
        </Svg>
    )
}