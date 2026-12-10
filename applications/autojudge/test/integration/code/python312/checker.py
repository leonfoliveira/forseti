import sys

n = int(open(sys.argv[1]).read())
tokens = open(sys.argv[2]).read().split()
sys.exit(42 if tokens == [str(2 * n)] else 43)
