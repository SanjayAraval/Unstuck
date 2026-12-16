// Integrations: I4 (Forge Key-Value Store via @forge/kvs)

import { kvs } from '@forge/kvs';

/**
 * Read a JSON value from Forge Key-Value Store.
 * @param {string} key
 * @param {*} [fallback=null]
 * @returns {Promise<*>}
 */
export async function getStoreValue(key, fallback = null) {
  const value = await kvs.get(key);
  return value === undefined || value === null ? fallback : value;
}

/**
 * Write a JSON value to Forge Key-Value Store.
 * @param {string} key
 * @param {*} value
 * @returns {Promise<void>}
 */
export async function setStoreValue(key, value) {
  await kvs.set(key, value);
}

/**
 * Delete a key from Forge Key-Value Store.
 * @param {string} key
 * @returns {Promise<void>}
 */
export async function deleteStoreValue(key) {
  await kvs.delete(key);
}
