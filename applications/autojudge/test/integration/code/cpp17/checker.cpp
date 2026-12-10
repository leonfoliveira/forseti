#include <fstream>
#include <string>

int main(int argc, char **argv) {
    std::ifstream input(argv[1]), output(argv[2]);
    long long n;
    input >> n;
    std::string token, extra;
    if (!(output >> token) || (output >> extra)) return 43;
    return token == std::to_string(2 * n) ? 42 : 43;
}
