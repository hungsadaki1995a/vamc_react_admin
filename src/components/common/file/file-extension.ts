/** Lower-case extension of a file name ('' when there is none). */
export const fileExtension = (name: string) => (name.includes('.') ? (name.split('.').pop()?.toLowerCase() ?? '') : '');
