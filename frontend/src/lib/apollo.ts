import { ApolloClient, HttpLink, InMemoryCache, from } from "@apollo/client/core";
import { setContext } from "@apollo/client/link/context";
import { readCookie } from "./csrf";

const httpLink = new HttpLink({
  uri: "/backend/graphql",
  credentials: "include",
});

const csrfLink = setContext((__operation, { headers }) => {
  const token = readCookie("XSRF-TOKEN");

  return {
    headers: {
      ...headers,
      Accept: "application/json",
      ...(token ? { "X-XSRF-TOKEN": token } : {}),
    },
  };
});

export const apolloClient = new ApolloClient({
  link: from([csrfLink, httpLink]),
  cache: new InMemoryCache(),
  defaultOptions: {
    watchQuery: { fetchPolicy: "network-only" },
    query: { fetchPolicy: "network-only" },
  },
});
