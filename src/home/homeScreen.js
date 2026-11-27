
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function HomeScreen() {
  const handleMenu = () => {
    console.log('Menu clicked');
  };

  const handleProfile = () => {
    console.log('Profile clicked');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>

      {/* Header */}
      <View style={styles.header}>

        {/* Menu Icon */}
        <TouchableOpacity onPress={handleMenu}>
          <Ionicons name="menu" size={28} color="#fff" />
        </TouchableOpacity>

        {/* App Title */}
        <Text style={styles.headerTitle}>Sales Portal</Text>

        {/* Profile Icon */}
        <TouchableOpacity onPress={handleProfile}>
          <Ionicons
            name="person-circle-outline"
            size={32}
            color="#fff"
          />
        </TouchableOpacity>

      </View>

      {/* Home Content */}
      <View style={styles.content}>
        <Text style={styles.title}>
          Welcome to Home Screen!
        </Text>
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },

  header: {
    height: 60,
    backgroundColor: '#1E40AF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    justifyContent: 'space-between',
  },

  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    marginLeft: 20,
  },

  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },

  title: {
    fontSize: 24,
    fontWeight: 'bold',
  },
});
