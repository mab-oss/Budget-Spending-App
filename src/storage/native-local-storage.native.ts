// Phones have no localStorage, so expo-sqlite adds one that works the same way.
// Only phones load this file. The browser loads native-local-storage.ts instead.
import 'expo-sqlite/localStorage/install';
