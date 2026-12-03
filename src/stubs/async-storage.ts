/** Web stub — MetaMask SDK optionally imports React Native AsyncStorage. */
const AsyncStorage = {
  getItem: async (_key: string) => null as string | null,
  setItem: async (_key: string, _value: string) => undefined,
  removeItem: async (_key: string) => undefined,
  mergeItem: async (_key: string, _value: string) => undefined,
  clear: async () => undefined,
  getAllKeys: async () => [] as string[],
  multiGet: async (keys: string[]) => keys.map((k) => [k, null] as [string, string | null]),
  multiSet: async (_entries: [string, string][]) => undefined,
  multiRemove: async (_keys: string[]) => undefined,
  multiMerge: async (_entries: [string, string][]) => undefined,
};

export default AsyncStorage;