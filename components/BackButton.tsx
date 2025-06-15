import {Ionicons} from '@expo/vector-icons';
import {router} from 'expo-router';
import React from 'react';
import {TouchableOpacity} from 'react-native';

const BackButton = () => {
    return (
        <TouchableOpacity
            onPress={() => router.back()}
            className="flex-row gap-3"
        >
            <Ionicons name="chevron-back" size={26} color="black"/>
        </TouchableOpacity>
    );
}
export default BackButton;
