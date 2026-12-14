package com.forsetijudge.core.util

import java.net.Inet4Address
import java.net.InetAddress
import java.net.UnknownHostException

/**
 * Parses and compares IPv4 and IPv6 addresses and CIDR blocks, for the contest and member IP rules.
 *
 * Only address literals are accepted: a host name is never resolved. IPv4-mapped IPv6 addresses
 * (`::ffff:192.0.2.1`) are treated as their IPv4 address.
 */
object IpAddressUtil {
    private val IPV4_REGEX =
        Regex("^((25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])\\.){3}(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])$")
    private val IPV6_CHARS_REGEX = Regex("^[0-9a-fA-F:.]+$")
    private val PREFIX_REGEX = Regex("^(0|[1-9][0-9]{0,2})$")

    /**
     * Parses an IPv4 or IPv6 address literal.
     *
     * @return The address, or null when the value is not an address literal.
     */
    fun parseAddress(value: String): InetAddress? {
        val isLiteral =
            IPV4_REGEX.matches(value) ||
                (value.contains(':') && IPV6_CHARS_REGEX.matches(value))
        if (!isLiteral) {
            return null
        }
        // A literal with ':' is parsed as IPv6 and never looked up; a dotted quad is parsed as IPv4
        return try {
            InetAddress.getByName(value)
        } catch (_: UnknownHostException) {
            null
        }
    }

    /**
     * Whether the value is an IPv4 or IPv6 address literal.
     */
    fun isValidAddress(value: String): Boolean = parseAddress(value) != null

    /**
     * Whether the value is an IPv4 (`a.b.c.d/0-32`) or IPv6 (`x::y/0-128`) CIDR block.
     */
    fun isValidCidr(value: String): Boolean = parseCidr(value) != null

    /**
     * Whether two address literals are the same address, whatever their notation.
     */
    fun isSameAddress(
        first: String,
        second: String,
    ): Boolean {
        val firstAddress = parseAddress(first) ?: return false
        val secondAddress = parseAddress(second) ?: return false
        return firstAddress == secondAddress
    }

    /**
     * Whether the address is inside the CIDR block. An address of the other IP version, an invalid
     * address or an invalid block is never in range.
     */
    fun isInRange(
        cidr: String,
        address: String,
    ): Boolean {
        val (network, prefix) = parseCidr(cidr) ?: return false
        val candidate = parseAddress(address)?.address ?: return false
        if (candidate.size != network.size) {
            return false
        }
        val fullBytes = prefix / 8
        for (i in 0 until fullBytes) {
            if (candidate[i] != network[i]) {
                return false
            }
        }
        val remainingBits = prefix % 8
        if (remainingBits == 0) {
            return true
        }
        val mask = (0xFF shl (8 - remainingBits)) and 0xFF
        return (candidate[fullBytes].toInt() and mask) == (network[fullBytes].toInt() and mask)
    }

    private fun parseCidr(value: String): Pair<ByteArray, Int>? {
        val parts = value.split('/')
        if (parts.size != 2 || !PREFIX_REGEX.matches(parts[1])) {
            return null
        }
        val address = parseAddress(parts[0]) ?: return null
        val prefix = parts[1].toInt()
        val maxPrefix = if (address is Inet4Address) 32 else 128
        if (prefix > maxPrefix) {
            return null
        }
        return address.address to prefix
    }
}
