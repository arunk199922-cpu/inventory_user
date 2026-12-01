
import React, { useEffect, useState } from 'react';

import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

import { auth, db } from '../../config/firebase';
import LogoutButton from '../components/LogoutButton';

export default function HomeScreen() {
  const router = useRouter();

  const [userName, setUserName] = useState('');
  const [loading, setLoading] = useState(true);

  // Fetch logged-in user's details
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setUserName('');
        setLoading(false);
        router.replace('/login');
        return;
      }

      try {
        const userRef = doc(db, 'users', user.uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const userData = userSnap.data();

          setUserName(
            userData.name || user.displayName || user.email || 'User'
          );
        } else {
          setUserName(user.displayName || user.email || 'User');
        }
      } catch (error) {
        console.log('Error fetching user details:', error);
        setUserName(user.displayName || user.email || 'User');
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const menuItems = [
    {
      title: 'View Products',
      subtitle: 'Browse available products',
      icon: 'cube-outline',
      color: '#2563EB',
      background: '#DBEAFE',
      route: '/products',
    },
    {
      title: 'Request Products',
      subtitle: 'Request products from inventory',
      icon: 'clipboard-outline',
      color: '#16A34A',
      background: '#DCFCE7',
      route: '/request-products',
    },
    {
      title: 'My Orders',
      subtitle: 'View and track your orders',
      icon: 'cart-outline',
      color: '#D97706',
      background: '#FEF3C7',
      route: '/my-orders',
    },
    // {
    //   title: 'Help & Support',
    //   subtitle: 'Get help and assistance',
    //   icon: 'headset-outline',
    //   color: '#9333EA',
    //   background: '#F3E8FF',
    //   route: '/help',
    // },

    {
      title: 'Dashboard',
      subtitle: 'View your dashboard',
      icon: 'grid-outline',
      color: '#1E40AF',
      background: '#DBEAFE',
      route: '/dash-board',
    },
  ];

  const handleProfile = () => {
    router.push('/profile');
  };

  const handleNavigation = (route) => {
    router.push(route);
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.loaderContainer}>
        <ActivityIndicator size="large" color="#1E40AF" />
        <Text style={styles.loadingText}>Loading your dashboard...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Sales Portal</Text>

        <View style={styles.headerActions}>
          <LogoutButton light style={styles.logoutButton} />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            onPress={handleProfile}
          >
            {/* <Ionicons
              name="person-circle-outline"
              size={32}
              color="#fff"
            /> */}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >

        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeText}>
            Hello, {userName}! 👋
          </Text>

          <Text style={styles.subtitle}>
            Welcome back. What would you like to do today?
          </Text>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>
          Quick Actions
        </Text>

        <View style={styles.gridContainer}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={styles.card}
              activeOpacity={0.7}
              onPress={() => handleNavigation(item.route)}
            >
              <View
                style={[
                  styles.iconContainer,
                  { backgroundColor: item.background },
                ]}
              >
                <Ionicons
                  name={item.icon}
                  size={30}
                  color={item.color}
                />
              </View>

              <Text style={styles.cardTitle}>
                {item.title}
              </Text>

              <Text style={styles.cardSubtitle}>
                {item.subtitle}
              </Text>

              <View style={styles.arrowContainer}>
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color="#64748B"
                />
              </View>
            </TouchableOpacity>
          ))}
        </View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F4F7FB',
  },

  loaderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F4F7FB',
  },

  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#64748B',
  },

  header: {
    height: 60,
    backgroundColor: '#1E40AF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },

  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },

  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  logoutButton: {
    marginRight: 8,
  },

  scrollContent: {
    padding: 16,
    paddingBottom: 30,
  },

  welcomeSection: {
    marginTop: 12,
    marginBottom: 28,
  },

  welcomeText: {
    fontSize: 25,
    fontWeight: 'bold',
    color: '#172554',
  },

  subtitle: {
    fontSize: 14,
    color: '#64748B',
    marginTop: 8,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 16,
  },

  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },

  card: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    minHeight: 175,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },

  iconContainer: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },

  cardTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1E293B',
  },

  cardSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 6,
    lineHeight: 18,
  },

  arrowContainer: {
    position: 'absolute',
    right: 14,
    bottom: 12,
  },
});
