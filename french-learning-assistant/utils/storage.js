export const storage = {
  async get(key, defaultValue = null) {
    const data = await chrome.storage.local.get([key]);
    return key in data ? data[key] : defaultValue;
  },
  async set(key, value) {
    return chrome.storage.local.set({ [key]: value });
  }
};
