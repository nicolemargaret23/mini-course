// Live build. REPLACE the placeholder with your site's address (https, no trailing slash) before `npm run build`.
const apiOrigin = 'https://REPLACE-WITH-YOUR-SITE.example';

export const environment = {
  apiUrl: `${apiOrigin}/api/courses`,
  // Image URLs from the API are paths that start with /uploads, so they need this origin in front.
  apiOrigin,
};
