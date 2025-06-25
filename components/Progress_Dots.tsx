import {View} from 'react-native';
import React from "react";

interface ProgressDotsProps {
    totalSteps: number;
    currentStep: number;
    background?: string;
    height?: number;
}

const ProgressDots: React.FC<ProgressDotsProps> = ({totalSteps, currentStep, background, height}) => {
    return (
        <View style={{flexDirection: 'row', justifyContent: 'space-between', marginVertical: 16, width: '100%', paddingHorizontal: 10}}>
            {Array.from({length: totalSteps}).map((_, index) => (
                <View
                    key={index}
                    style={{
                        flex: 1,
                        height: (height ? height : 8),
                        borderRadius: 4,
                        backgroundColor: index <= currentStep ? ( background ? background : '#E1699D') : '#ccc',
                        marginHorizontal: 2,
                    }}
                />

            ))}
        </View>
    );
};

export default ProgressDots;
