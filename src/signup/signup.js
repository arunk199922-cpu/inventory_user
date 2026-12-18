import React, { useState } from 'react';

import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';

import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';


import {
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';

import {
  collection,
  doc,
  getDocs,
  setDoc,
  serverTimestamp,
} from 'firebase/firestore';

import { auth, db } from '../../config/firebase';
import { colors } from '../colour/colours';

const Signup = () => {

  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  const handleSignup = async () => {

    if (
      !name.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !password ||
      !confirmPassword
    ) {
      Alert.alert('Validation Error', 'Please fill all fields');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid email');
      return;
    }

    if (!/^\d{10}$/.test(phone.trim())) {
      Alert.alert('Invalid Phone', 'Enter a valid 10-digit number');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Weak Password', 'Password must contain at least 6 characters');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Password Error', 'Passwords do not match');
      return;
    }

    try {

      setLoading(true);

      // 1. Create Firebase Authentication account
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email.trim().toLowerCase(),
        password
      );

      const user = userCredential.user;

      // 2. Update Firebase profile
      await updateProfile(user, {
        displayName: name.trim(),
      });

      // 3. Assign every existing floor, tower, and counter to the new user.
      const [floorsSnapshot, countersSnapshot] = await Promise.all([
        getDocs(collection(db, 'floors')),
        getDocs(collection(db, 'counters')),
      ]);

      const floors = floorsSnapshot.docs.map((floor) => ({
        id: floor.id,
        ...floor.data(),
      }));
      const counters = countersSnapshot.docs.map((counter) => ({
        id: counter.id,
        ...counter.data(),
      }));
      const assignedLocations = floors.map((floor) => ({
        floorId: floor.id,
        floorName: floor.floorName || floor.name || 'Floor',
        towerName: floor.towerName || 'Tower A',
        counters: counters
          .filter((counter) => counter.floorId === floor.id)
          .map((counter) => ({
            id: counter.id,
            name: counter.counterName || counter.name || 'Counter',
          })),
      }));

      // 4. Create Firestore user document
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        role: 'user',
        isActive: true,
        assignedLocations,
        assignedFloorIds: floors.map((floor) => floor.id),
        assignedCounterIds: counters.map((counter) => counter.id),
        createdAt: serverTimestamp(),
      });

      Alert.alert(
        'Registration Successful',
        'Your account has been created successfully!'
      );
      router.replace('/home')

      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setConfirmPassword('');

    } catch (error) {

      console.log('Signup Error:', error.code, error.message);

      let errorMessage = 'Something went wrong. Please try again.';

      switch (error.code) {

        case 'auth/email-already-in-use':
          errorMessage = 'This email is already registered.';
          break;

        case 'auth/invalid-email':
          errorMessage = 'Invalid email address.';
          break;

        case 'auth/weak-password':
          errorMessage = 'Password must contain at least 6 characters.';
          break;

        case 'permission-denied':
          errorMessage = 'You do not have permission to save user details.';
          break;

        case 'auth/network-request-failed':
          errorMessage = 'Please check your internet connection.';
          break;

        default:
          errorMessage = error.message;

      }

      Alert.alert('Registration Failed', errorMessage);

    } finally {

      setLoading(false);

    }
  };

  const handleLoginNavigation = () => {
    router.replace('/login');
  }

  return (

    <KeyboardAvoidingView
      style={styles.mainContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >

        <View style={styles.brandMark}>
          <Ionicons name="cube-outline" size={28} color={colors.white} />
        </View>

        <Text style={styles.title}>Create Account</Text>

        <Text style={styles.subtitle}>
          Register to Inventory Stock Management
        </Text>

        <Text style={styles.label}>Full Name</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter your full name"
          value={name}
          onChangeText={setName}
          autoCapitalize="words"
        />

        <Text style={styles.label}>Email Address</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter your email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Phone Number</Text>

        <TextInput
          style={styles.input}
          placeholder="Enter 10-digit phone number"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          maxLength={10}
        />


        <Text style={styles.label}>Password</Text>

        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Enter password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowPassword(!showPassword)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color={colors.muted}
            />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>Confirm Password</Text>

        <View style={styles.passwordContainer}>
          <TextInput
            style={styles.passwordInput}
            placeholder="Confirm password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() =>
              setShowConfirmPassword(!showConfirmPassword)
            }
            activeOpacity={0.7}
          >
            <Ionicons
              name={
                showConfirmPassword
                  ? 'eye-off-outline'
                  : 'eye-outline'
              }
              size={22}
              color={colors.muted}
            />
          </TouchableOpacity>
        </View>


        <TouchableOpacity
          style={[
            styles.button,
            loading && styles.disabledButton,
          ]}
          onPress={handleSignup}
          disabled={loading}
        >

          {loading ? (

            <ActivityIndicator color="#FFFFFF" />

          ) : (

            <Text style={styles.buttonText}>
              Register
            </Text>

          )}

        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleLoginNavigation}
        >
          <Text style={styles.loginLink}>
            Already have an account? Login
          </Text>
        </TouchableOpacity>

      </ScrollView>

    </KeyboardAvoidingView>
  );
};

export default Signup;

const styles = StyleSheet.create({

  mainContainer: {
    flex: 1,
    backgroundColor: colors.background,
  },

  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },

  brandMark: {
    width: 60,
    height: 60,
    borderRadius: 19,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
    alignSelf: 'center',
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 6,
  },

  subtitle: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    marginBottom: 28,
    lineHeight: 20,
  },

  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 8,
  },

  input: {
    height: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 15,
    fontSize: 14,
    backgroundColor: colors.surface,
    marginBottom: 16,
    color: colors.text,
  },

  button: {
    height: 54,
    backgroundColor: colors.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },

  disabledButton: {
    opacity: 0.6,
  },

  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
  },

  loginLink: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 20,
  },


passwordContainer: {
  height: 52,
  flexDirection: 'row',
  alignItems: 'center',
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 12,
  backgroundColor: colors.surface,
  marginBottom: 16,
},

passwordInput: {
  flex: 1,
  height: '100%',
  paddingHorizontal: 15,
  fontSize: 14,
  color: colors.text,
},

eyeButton: {
  height: 52,
  width: 48,
  alignItems: 'center',
  justifyContent: 'center',
},


});
