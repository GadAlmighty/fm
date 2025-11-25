interface ErrorStateProps {
    message: string;
    onRetry?: () => void;
}

export const ErrorState = ({ message, onRetry }: ErrorStateProps) => {
    return (
        <div className="flex flex-col items-center justify-center py-12 gap-4 text-center">
            <div className="text-red-500 text-5xl">⚠️</div>
            <p className="text-gray-300 max-w-md">{message}</p>
            {onRetry && (
                <button
                    onClick={onRetry}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors"
                >
                    Try Again
                </button>
            )}
        </div>
    );
};
