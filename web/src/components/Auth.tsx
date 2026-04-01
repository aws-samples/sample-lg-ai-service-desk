import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';

interface AuthProps {
  children: React.ReactNode;
}

export const Auth: React.FC<AuthProps> = ({ children }) => {
  return (
    <Authenticator
      signUpAttributes={['email']}
      loginMechanisms={['email']}
    >
      {children}
    </Authenticator>
  );
};
