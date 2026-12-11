import java.io.File
import kotlin.system.exitProcess

fun main(args: Array<String>) {
    val n = File(args[0]).readText().trim().toLong()
    val tokens = File(args[1]).readText().trim().split(Regex("\\s+"))
    exitProcess(if (tokens.size == 1 && tokens[0] == (2 * n).toString()) 42 else 43)
}
