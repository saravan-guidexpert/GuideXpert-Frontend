export function discoveryStatus(collection) {
  if (!collection || Number.isInteger(collection.providerReportedPosts)) return null;
  switch (collection.status) {
    case 'authorized':
    case 'queued':
      return collection.progress?.stored > 0 ? 'Collecting' : 'Discovering';
    case 'collecting':
    case 'ingesting':
      return 'Collecting';
    case 'completed':
    case 'partially_completed':
      return collection.exhausted ? 'Feed exhausted' : 'Partial';
    default:
      return null;
  }
}
