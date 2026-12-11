#include <stdlib.h>
#include <string.h>

int main(void) {
    while (1) {
        char *block = malloc(100000000);
        if (block != NULL) memset(block, 1, 100000000);
    }
}
