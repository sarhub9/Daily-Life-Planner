import { Alert } from 'react-native';

/** Native confirm dialog used before every delete (same wording as the web app's confirm popup). */
export function confirmDelete(what: string, name: string, onConfirm: () => void) {
  Alert.alert(`Delete ${what}?`, `“${name}” will be deleted permanently.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: onConfirm },
  ]);
}
