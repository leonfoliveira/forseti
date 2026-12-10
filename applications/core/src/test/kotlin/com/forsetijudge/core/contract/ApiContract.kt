package com.forsetijudge.core.contract

import com.forsetijudge.core.api.http.sse.fanout.SSEFanoutMessage
import com.forsetijudge.core.config.JacksonConfig
import com.networknt.schema.SchemaLocation
import com.networknt.schema.SchemaRegistry
import com.networknt.schema.SpecificationVersion
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertTrue
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.KotlinModule
import java.nio.file.Files
import java.nio.file.Path
import kotlin.io.path.invariantSeparatorsPathString
import kotlin.io.path.isRegularFile
import kotlin.io.path.name
import kotlin.io.path.relativeTo

/**
 * Access to the HTTP and SSE contracts in contracts/api, shared with the webapp, which runs the mirror tests in
 * test/contract/ApiContract.test.ts.
 */
object ApiContract {
    private const val BASE_ID = "https://forsetijudge.com/contracts/api/"

    // A UUID is 36 characters, preceded by the dash that separates it from the room kind
    private const val ROOM_ID_SUFFIX_LENGTH = 37

    /** Serializes values the way the application does (see JacksonConfig). */
    val objectMapper: JsonMapper =
        JsonMapper
            .builder()
            .addModule(KotlinModule.Builder().build())
            .also { JacksonConfig().jsonMapperBuilderCustomizer().customize(it) }
            .build()

    private val contractsDir: Path = Path.of(System.getProperty("contracts.dir", "../../contracts"), "api")

    /** Paths of every schema, relative to contracts/api, such as response/contest.schema.json. */
    val schemaPaths: List<String> =
        Files.walk(contractsDir).use { paths ->
            paths
                .filter { it.isRegularFile() && it.name.endsWith(".schema.json") }
                .map { it.relativeTo(contractsDir).invariantSeparatorsPathString }
                .sorted()
                .toList()
        }

    private val registry =
        SchemaRegistry.withDefaultDialect(SpecificationVersion.DRAFT_2020_12) { builder ->
            builder.schemas(schemaPaths.associate { BASE_ID + it to Files.readString(contractsDir.resolve(it)) })
        }

    fun read(path: String): JsonNode = objectMapper.readTree(Files.readString(contractsDir.resolve(path)))

    /** Asserts the value, serialized as the application does, satisfies the schema at the given path. */
    fun assertValid(
        path: String,
        value: Any?,
    ) {
        val json = value as? JsonNode ?: objectMapper.readTree(objectMapper.writeValueAsString(value))
        val schema = registry.getSchema(SchemaLocation.of(BASE_ID + path))
        val errors =
            schema.validate(json) { context ->
                context.executionConfig { it.formatAssertionsEnabled(true) }
            }
        assertTrue(errors.isEmpty(), "$json violates $path: $errors")
    }

    /** The room kind of a room name, such as admin-dashboard for admin-dashboard-{contestId}. */
    fun roomKind(room: String): String = room.dropLast(ROOM_ID_SUFFIX_LENGTH)

    /** Asserts an SSE message is declared in sse.json for its room and its data satisfies the declared schema. */
    fun assertSseMessage(message: SSEFanoutMessage) {
        val roomKind = roomKind(message.room)
        val schemaPath =
            read("sse.json")
                .get("rooms")
                .get(roomKind)
                ?.get(message.eventName)
                ?.asString()
        assertNotNull(schemaPath, "${message.eventName} on $roomKind is not declared in contracts/api/sse.json")
        assertValid(schemaPath!!, message.data)
    }
}
