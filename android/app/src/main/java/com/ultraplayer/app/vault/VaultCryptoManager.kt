package com.ultraplayer.app.vault

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec

/**
 * Hardware-backed Android Keystore AES-256-GCM encryption manager for Private Vault.
 * PINs are never stored in plain text: verified via PBKDF2WithHmacSHA256 with random salt.
 */
class VaultCryptoManager(private val context: Context) {

    private val keyAlias = "ultra_player_vault_master_key"
    private val keyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
    private val vaultDir = File(context.filesDir, "private_vault").apply { mkdirs() }
    private val prefs = context.getSharedPreferences("vault_security", Context.MODE_PRIVATE)

    private fun getOrCreateMasterKey(): SecretKey {
        val existing = keyStore.getEntry(keyAlias, null) as? KeyStore.SecretKeyEntry
        if (existing != null) return existing.secretKey

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        val spec = KeyGenParameterSpec.Builder(
            keyAlias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .build()
        generator.init(spec)
        return generator.generateKey()
    }

    fun isPinConfigured(): Boolean = prefs.contains("pin_hash") && prefs.contains("pin_salt")

    fun setPin(pin: String) {
        val salt = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val hash = derivePinHash(pin, salt)
        prefs.edit()
            .putString("pin_salt", Base64.encodeToString(salt, Base64.NO_WRAP))
            .putString("pin_hash", Base64.encodeToString(hash, Base64.NO_WRAP))
            .apply()
    }

    fun verifyPin(pin: String): Boolean {
        val saltB64 = prefs.getString("pin_salt", null) ?: return false
        val expectedB64 = prefs.getString("pin_hash", null) ?: return false
        val salt = Base64.decode(saltB64, Base64.NO_WRAP)
        val expected = Base64.decode(expectedB64, Base64.NO_WRAP)
        val candidate = derivePinHash(pin, salt)
        if (candidate.size != expected.size) return false
        var diff = 0
        for (i in candidate.indices) diff = diff or (candidate[i].toInt() xor expected[i].toInt())
        return diff == 0
    }

    private fun derivePinHash(pin: String, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(pin.toCharArray(), salt, 150_000, 256)
        return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
    }

    fun encryptToVault(id: String, plaintext: ByteArray): File {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateMasterKey())
        val iv = cipher.iv
        val encrypted = cipher.doFinal(plaintext)

        val outFile = File(vaultDir, "$id.upv")
        outFile.outputStream().use { out ->
            out.write(iv.size)
            out.write(iv)
            out.write(encrypted)
        }
        return outFile
    }

    fun decryptFromVault(id: String): ByteArray {
        val file = File(vaultDir, "$id.upv")
        val allBytes = file.readBytes()
        val ivLen = allBytes[0].toInt() and 0xFF
        val iv = allBytes.copyOfRange(1, 1 + ivLen)
        val ciphertext = allBytes.copyOfRange(1 + ivLen, allBytes.size)

        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateMasterKey(), GCMParameterSpec(128, iv))
        return cipher.doFinal(ciphertext)
    }

    fun deleteFromVault(id: String): Boolean = File(vaultDir, "$id.upv").delete()
}
