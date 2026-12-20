export const examples = {
  cpp: {
    name: 'C++', standards: ['20', '23', '17', '14', '11'], engine: 'Clang 22',
    code: `#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int n;
    if (!(cin >> n) || n < 0) return 1;

    vector<int> numbers(n);
    for (int& x : numbers) cin >> x;

    // 오름차순으로 정렬
    sort(numbers.begin(), numbers.end());

    cout << "Sorted: ";
    for (int x : numbers) cout << x << " ";
    cout << endl;

    return 0;
}
`,
  },
  c: {
    name: 'C', standards: ['17', '23', '11'], engine: 'Clang 22',
    code: `#include <stdio.h>

int main(void) {
    int n, x, sum = 0;
    if (scanf("%d", &n) != 1) return 1;
    for (int i = 0; i < n; ++i) {
        if (scanf("%d", &x) != 1) return 1;
        sum += x;
    }
    printf("Sum: %d\\n", sum);
    return 0;
}
`,
  },
  py: {
    name: 'Python', engine: 'CPython 3.12',
    code: 'n = int(input())\nnumbers = list(map(int, input().split()))\n\nprint("Sorted:", *sorted(numbers[:n]))\n',
  },
  js: {
    name: 'JavaScript', engine: 'QuickJS',
    code: 'const n = Number(readline());\nconst numbers = readline().split(" ").map(Number);\n\nnumbers.sort((a, b) => a - b);\nconsole.log("Sorted:", ...numbers.slice(0, n));\n',
  },
  ts: {
    name: 'TypeScript', engine: 'TS 5.9 · QuickJS',
    code: 'const n: number = Number(readline());\nconst numbers: number[] = readline().split(" ").map(Number);\n\nnumbers.sort((a, b) => a - b);\nconsole.log("Sorted:", ...numbers.slice(0, n));\n',
  },
}
export const sampleInput = '5\n42 7 19 3 25'
