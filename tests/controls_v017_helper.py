import sys
a=sys.argv[:]
sys.argv=sys.argv[:1]
from windows_smoke import endpoint
sys.argv=a
