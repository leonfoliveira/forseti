import sys

# Accepts the double of the input number: exit 42 accepts, 43 rejects
n = int(open(sys.argv[1]).read())
tokens = open(sys.argv[2]).read().split()
sys.exit(42 if tokens == [str(2 * n)] else 43)
