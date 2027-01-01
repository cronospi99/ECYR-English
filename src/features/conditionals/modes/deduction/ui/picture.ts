/* Where the pictures of the cases are: `crank`, `crank-dark-gate`, `crank-end`… */
export const picture = (name: string) => new URL(`${import.meta.env.BASE_URL}images/conditionals/deduction/${name}.webp`, document.baseURI).href;
