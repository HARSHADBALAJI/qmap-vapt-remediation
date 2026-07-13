import logging
import traceback

from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger('accounts')


def custom_exception_handler(exc, context):
    logger.error(
        'Unhandled exception: %s\n%s',
        exc,
        ''.join(traceback.format_exception(type(exc), exc, exc.__traceback__)),
    )

    response = exception_handler(exc, context)

    if response is not None:
        return response

    return Response(
        {'detail': 'An unexpected error occurred. Please try again later.'},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )
