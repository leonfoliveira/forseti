#include <stdio.h>

int main(int argc, char **argv) {
    FILE *input = fopen(argv[1], "r"), *output = fopen(argv[2], "r");
    long long n, answer;
    char extra[2];
    if (fscanf(input, "%lld", &n) != 1) return 43;
    if (fscanf(output, "%lld", &answer) != 1 || fscanf(output, "%1s", extra) == 1) return 43;
    return answer == 2 * n ? 42 : 43;
}
