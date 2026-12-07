import { gql } from "@apollo/client/core";
export const ME_QUERY = gql`
  query Me {
    me {
      id
      name
      email
      avatarUrl
      emailVerifiedAt
      isActive

      role {
        id
        code
        name
      }

      division {
        id
        code
        name
      }
    }
  }
`;
