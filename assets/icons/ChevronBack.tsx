import Svg, {Path, SvgProps} from "react-native-svg";
import React from "react";

interface ChevronBackProps extends SvgProps {
    size?: number;
}

export const ChevronBack: React.FC<ChevronBackProps> = ({size = 59, ...props}) => (
    <Svg width="33" height="33" viewBox="0 0 33 33" fill="none">
        <Path d="M21.1406 7.21875L11.8594 16.5L21.1406 25.7812" stroke="black" stroke-width="1.5" stroke-linecap="round"
              stroke-linejoin="round"/>
    </Svg>

);