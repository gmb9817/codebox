// Only expose the predefined options, including when opening a shared link.
export function compileFlags({ standard, warnings, optimize, strict }) {
  return [
    '-std=' + standard,
    ...(warnings ? ['-Wall', '-Wextra'] : ['-w']),
    optimize ? '-O2' : '-O0',
    ...(strict && warnings ? ['-Werror'] : []),
  ]
}
