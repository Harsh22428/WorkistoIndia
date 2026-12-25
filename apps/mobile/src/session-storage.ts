import AsyncStorage from "@react-native-async-storage/async-storage";
import { AESEncryptionKey, AESKeySize, AESSealedData, aesDecryptAsync, aesEncryptAsync } from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const keyName = (name: string) => `jobodaya.key.${name}`;
const valueName = (name: string) => `jobodaya.value.${name}`;
const pending = new Map<string, Promise<void>>();

function serialize<T>(name: string, action: () => Promise<T>): Promise<T> {
  const result = (pending.get(name) ?? Promise.resolve()).then(action);
  const settled = result.then(() => {}, () => {});
  pending.set(name, settled);
  void settled.then(() => { if (pending.get(name) === settled) pending.delete(name); });
  return result;
}

async function removeItem(name: string) {
  await SecureStore.deleteItemAsync(keyName(name));
  await AsyncStorage.removeItem(valueName(name));
}

export const sessionStorage = {
  getItem(name: string) {
    return serialize(name, async () => {
      const [encodedKey, encrypted] = await Promise.all([
        SecureStore.getItemAsync(keyName(name)),
        AsyncStorage.getItem(valueName(name)),
      ]);
      if (!encodedKey || !encrypted) return null;
      try {
        const key = await AESEncryptionKey.import(encodedKey, "hex");
        const bytes = await aesDecryptAsync(AESSealedData.fromCombined(encrypted), key, {
          additionalData: new TextEncoder().encode(name),
        });
        return new TextDecoder().decode(bytes);
      } catch {
        await removeItem(name);
        return null;
      }
    });
  },
  setItem(name: string, value: string) {
    return serialize(name, async () => {
      const encodedKey = await SecureStore.getItemAsync(keyName(name));
      const key = encodedKey
        ? await AESEncryptionKey.import(encodedKey, "hex")
        : await AESEncryptionKey.generate(AESKeySize.AES256);
      if (!encodedKey) await SecureStore.setItemAsync(keyName(name), await key.encoded("hex"));
      const encrypted = await aesEncryptAsync(new TextEncoder().encode(value), key, {
        additionalData: new TextEncoder().encode(name),
      });
      await AsyncStorage.setItem(valueName(name), await encrypted.combined("base64"));
    });
  },
  removeItem: (name: string) => serialize(name, () => removeItem(name)),
};
