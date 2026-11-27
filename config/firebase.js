
import { initializeApp } from 'firebase/app';

import {
    initializeAuth,
    getReactNativePersistence,
} from 'firebase/auth';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyBGynWU_B5uErCUb25SvTTQ9_cbkfEe5NQ",
    authDomain: "inventory-317a9.firebaseapp.com",
    projectId: "inventory-317a9",
    storageBucket: "inventory-317a9.firebasestorage.app",
    messagingSenderId: "829099861819",
    appId: "1:829099861819:web:48c1d6b1a8107bb728391e",
    measurementId: "G-1VHLT3537X"
};

const app = initializeApp(firebaseConfig);

// Persist login information between app restarts
export const auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
});

// Initialize Firestore
export const db = getFirestore(app);
