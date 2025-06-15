import {Ionicons} from '@expo/vector-icons';
import {router} from 'expo-router';
import React from 'react';
import {TouchableOpacity} from 'react-native';

const WhiteBackButton = () => {
    return (
        <TouchableOpacity
            onPress={() => router.back()}
            className="flex-row gap-3"
        >
            <Ionicons name="chevron-back" size={26} color="white"/>
        </TouchableOpacity>
    );
}
export default WhiteBackButton;
