import java.nio.file.Files;
import java.nio.file.Path;

public class Checker {
    public static void main(String[] args) throws Exception {
        long n = Long.parseLong(Files.readString(Path.of(args[0])).trim());
        String[] tokens = Files.readString(Path.of(args[1])).trim().split("\\s+");
        System.exit(tokens.length == 1 && tokens[0].equals(Long.toString(2 * n)) ? 42 : 43);
    }
}
