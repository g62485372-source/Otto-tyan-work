import os
os.makedirs('out', exist_ok=True)
open('out/hello.txt', 'w').write('ok')
print('Связь с мастерской работает')
