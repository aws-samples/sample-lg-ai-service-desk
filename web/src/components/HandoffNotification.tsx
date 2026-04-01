import React from 'react';

interface HandoffNotificationProps {
  message: string;
}

const HandoffNotification: React.FC<HandoffNotificationProps> = ({ message }) => {
  return (
    <div className="flex justify-center my-2">
      <div className="bg-gray-100 text-gray-600 px-4 py-2 rounded-full border border-gray-200 text-sm">
        {message}
      </div>
    </div>
  );
};

export default HandoffNotification;
