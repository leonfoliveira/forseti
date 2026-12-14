package com.forsetijudge.core.util

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.CsvSource
import org.junit.jupiter.params.provider.ValueSource

class IpAddressUtilTest {
    @ParameterizedTest
    @ValueSource(strings = ["192.0.2.1", "0.0.0.0", "255.255.255.255", "2001:db8::1", "::1", "::", "::ffff:192.0.2.1"])
    fun `accepts IPv4 and IPv6 address literals`(value: String) {
        assertEquals(true, IpAddressUtil.isValidAddress(value))
    }

    @ParameterizedTest
    @ValueSource(
        strings = [
            "", "256.0.0.1", "192.0.2", "01.2.3.4", "localhost", "example.com",
            "2001:db8::g", "1:2:3:4:5:6:7:8:9", "fe80::1%eth0", "192.0.2.0/24",
        ],
    )
    fun `refuses anything else without resolving host names`(value: String) {
        assertNull(IpAddressUtil.parseAddress(value))
    }

    @ParameterizedTest
    @CsvSource(
        "192.0.2.0/24, true",
        "0.0.0.0/0, true",
        "192.0.2.1/32, true",
        "2001:db8::/32, true",
        "::/0, true",
        "2001:db8::1/128, true",
        "192.0.2.0/33, false",
        "2001:db8::/129, false",
        "192.0.2.0, false",
        "192.0.2.0/, false",
        "192.0.2.0/024, false",
        "host/24, false",
    )
    fun `validates IPv4 and IPv6 CIDR blocks`(
        value: String,
        isValid: Boolean,
    ) {
        assertEquals(isValid, IpAddressUtil.isValidCidr(value))
    }

    @ParameterizedTest
    @CsvSource(
        "192.0.2.0/24, 192.0.2.255, true",
        "192.0.2.0/24, 192.0.3.0, false",
        "192.0.2.128/25, 192.0.2.200, true",
        "192.0.2.128/25, 192.0.2.127, false",
        "0.0.0.0/0, 203.0.113.9, true",
        "2001:db8::/32, 2001:db8:ffff::1, true",
        "2001:db8::/32, 2001:db9::1, false",
        "2001:db8:abcd:12::/63, 2001:db8:abcd:13::1, true",
        "2001:db8:abcd:12::/63, 2001:db8:abcd:14::1, false",
        // An IPv6 client is never inside an IPv4 block, and the check does not throw
        "192.0.2.0/24, 2001:db8::1, false",
        "2001:db8::/32, 192.0.2.1, false",
        "192.0.2.0/24, ::ffff:192.0.2.7, true",
        "192.0.2.0/24, not-an-ip, false",
        "invalid, 192.0.2.1, false",
    )
    fun `checks whether an address is inside a block`(
        cidr: String,
        address: String,
        isInRange: Boolean,
    ) {
        assertEquals(isInRange, IpAddressUtil.isInRange(cidr, address))
    }

    @ParameterizedTest
    @CsvSource(
        "2001:db8::1, 2001:0db8:0:0:0:0:0:1, true",
        "192.0.2.1, ::ffff:192.0.2.1, true",
        "192.0.2.1, 192.0.2.2, false",
        "192.0.2.1, invalid, false",
    )
    fun `compares addresses whatever their notation`(
        first: String,
        second: String,
        isSame: Boolean,
    ) {
        assertEquals(isSame, IpAddressUtil.isSameAddress(first, second))
    }
}
