/**
 * Whether a file is one `accept` names, by HTML's three forms: an extension, a type, a whole kind (`image/*`). The platform
 * only hints with `accept`: its dialog offers "all files". A file whose type the system does not know (`''`) passes any
 * type token, since refusing it would refuse a real photo on a machine with no type for `.heic`; a server still checks.
 */
export const accepts = (accept: string, file: { readonly name: string; readonly type: string }): boolean => {
  const tokens = accept
    .toLowerCase()
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token !== '');
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return (
    tokens.length === 0 ||
    tokens.some((token) => {
      if (token.startsWith('.')) return name.endsWith(token);
      if (type === '' || token === '*/*') return true;
      return token.endsWith('/*') ? type.startsWith(token.slice(0, -1)) : type === token;
    })
  );
};
