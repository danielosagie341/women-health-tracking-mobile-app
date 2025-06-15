import {View} from 'react-native';
import React from "react";

interface ProgressDotsProps {
    totalSteps: number;
    currentStep: number;
    background?: string;
    width?: number;
    height?: number;
}

const ProgressDots: React.FC<ProgressDotsProps> = ({totalSteps, currentStep, background, width, height}) => {
    return (
        <View style={{flexDirection: 'row', justifyContent: 'space-evenly', marginVertical: 16, width: 300,}}>
            {Array.from({length: totalSteps}).map((_, index) => (
                <View
                    key={index}
                    style={{
                        width: (width ? width : 20),
                        height: (height ? height : 10),
                        borderRadius: 6,
                        backgroundColor: index <= currentStep ? ( background ? background : '#E1699D') : '#ccc',
                        marginHorizontal: 4,
                    }}
                />

            ))}
        </View>
    );
};

export default ProgressDots;
