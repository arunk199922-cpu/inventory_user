
import React, { useState } from 'react';

import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';

import { useRouter } from 'expo-router';

import { signInWithEmailAndPassword } from 'firebase/auth';

import { auth } from '../../config/firebase';

export default function Login() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {

    // Validate fields
    if (!email.trim() || !password) {
      Alert.alert(
        'Validation Error',
        'Please enter email and password'
      );
      return;
    }

    try {
      setLoading(true);

      // Firebase Login
      const userCredential = await signInWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );

      const user = userCredential.user;

      console.log('Login Successful:', user.uid);

      Alert.alert(
        'Success',
        'Login successful!'
      );

      // Navigate to Home
      router.replace('/home');

    } catch (error) {

      console.log('Login Error:', error.code, error.message);

      let errorMessage = 'Something went wrong. Please try again.';

      switch (error.code) {

        case 'auth/invalid-email':
          errorMessage = 'Please enter a valid email address.';
          break;

        case 'auth/invalid-credential':
        case 'auth/user-not-found':
        case 'auth/wrong-password':
          errorMessage = 'Invalid email or password.';
          break;

        case 'auth/user-disabled':
          errorMessage = 'Your account has been disabled.';
          break;

        case 'auth/too-many-requests':
          errorMessage = 'Too many attempts. Please try again later.';
          break;

        case 'auth/network-request-failed':
          errorMessage = 'Please check your internet connection.';
          break;

        default:
          errorMessage = error.message;
      }

      Alert.alert('Login Failed', errorMessage);

    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>

      <Text style={styles.title}>Login Screen</Text>

      <TextInput
        placeholder="Email"
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <TextInput
        placeholder="Password"
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />

      <TouchableOpacity
        style={[
          styles.button,
          loading && styles.disabledButton
        ]}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Login</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push('/signup')}
      >
        <Text style={styles.signupText}>
          Don't have an account? Sign Up
        </Text>
      </TouchableOpacity>

    </View>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 20,
  },

  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 30,
  },

  button: {
    backgroundColor: '#007AFF',
    padding: 15,
    width: 200,
    alignItems: 'center',
    borderRadius: 8,
  },

  disabledButton: {
    opacity: 0.6,
  },

  buttonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
  },

  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    width: 200,
    marginBottom: 10,
    borderRadius: 8,
  },

  signupText: {
    color: '#007AFF',
    marginTop: 20,
  },

});
